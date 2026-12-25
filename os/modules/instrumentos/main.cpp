// Registro de instrumentos: lee renglones de un puerto serie y los guarda con fecha en CSV. Sólo lee; nunca envía órdenes al equipo.
// Con Pro agrega gráfico, mínimo, máximo, promedio y alarmas por límites.
#include "../../sdk/blackline.hpp"
#include <algorithm>
#include <cerrno>
#include <cmath>
#include <chrono>
#include <ctime>
#include <deque>
#include <fcntl.h>
#include <termios.h>
using namespace blackline;
static const std::pair<const char*, speed_t> SPEEDS[] = {{"4800", B4800}, {"9600", B9600}, {"19200", B19200}, {"57600", B57600}, {"115200", B115200}};
/// Números que trae un renglón, con punto o coma decimal: «TEMP;24.5;HUM;56» da 24.5 y 56.
static std::vector<double> numbers(const std::string& s) {
    std::vector<double> v; size_t i = 0;
    while (i < s.size() && v.size() < 16) {
        bool digit = isdigit((unsigned char)s[i]); if (!digit || (i && (isalnum((unsigned char)s[i - 1]) || s[i - 1] == '_'))) { i++; continue; }
        size_t j = i; std::string n; bool dot = false; if (i && s[i - 1] == '-') n = "-";
        while (j < s.size() && (isdigit((unsigned char)s[j]) || (!dot && (s[j] == '.' || s[j] == ',') && j + 1 < s.size() && isdigit((unsigned char)s[j + 1])))) { if (!isdigit((unsigned char)s[j])) { dot = true; n += '.'; } else n += s[j]; j++; }
        v.push_back(std::strtod(n.c_str(), nullptr)); i = j; }
    return v;
}
/// Rango habitual de un valor: mediana de los últimos 60 datos ± 6 desvíos robustos (MAD). Un dato suelto fuera de rango no corre el centro.
/// El margen nunca es menor que el 1 % del valor ni que el paso más chico del equipo, para no marcar la resolución del sensor.
struct Usual { bool ok = false; double from = 0, to = 0; };
static double middle(std::vector<double> v) { auto m = v.begin() + long(v.size() / 2); std::nth_element(v.begin(), m, v.end()); return *m; }
static Usual usual_range(const std::deque<double>& d) {
    if (d.size() < 20) return {};
    std::vector<double> v(d.end() - long(std::min<size_t>(60, d.size())), d.end()); double m = middle(v), step = INFINITY;
    for (size_t i = 1; i < v.size(); i++) if (double s = std::fabs(v[i] - v[i - 1]); s > 0) step = std::min(step, s);
    std::vector<double> a; for (double x : v) a.push_back(std::fabs(x - m)); double s = std::max({1.4826 * middle(a), 0.01 * std::fabs(m), std::isfinite(step) ? step : 0.0});
    if (s <= 0) return {};
    return {true, m - 6 * s, m + 6 * s};
}
struct Channel { std::deque<double> last; double lo = INFINITY, hi = -INFINITY, sum = 0; size_t n = 0; bool has_low = false, has_high = false, out = false; double low = 0, high = 0, gain = 1, offset = 0; };
/// «x * 0,01 + 5» → ganancia y corrimiento. «x» sola quita la calibración.
static bool formula(std::string s, double& gain, double& offset) {
    std::string c; for (char k : s) if (k != ' ') c += k == ',' ? '.' : char(tolower((unsigned char)k));
    if (c.empty() || c[0] != 'x') return false;
    size_t i = 1; gain = 1; offset = 0; auto number_at = [&](double& v) { if (i >= c.size() || !(isdigit((unsigned char)c[i]) || c[i] == '.' || c[i] == '-')) return false; char* e = nullptr; v = std::strtod(c.c_str() + i, &e); size_t n = size_t(e - c.c_str()); bool ok = n > i; i = n; return ok && std::isfinite(v); };
    double v; if (i < c.size() && (c[i] == '*' || c[i] == '/')) { bool div = c[i++] == '/'; if (!number_at(v) || v == 0) return false; gain = div ? 1 / v : v; }
    if (i < c.size() && (c[i] == '+' || c[i] == '-')) { bool neg = c[i++] == '-'; if (!number_at(v)) return false; offset = neg ? -v : v; }
    return i == c.size();
}
int main() {
    const bool en = english(), licensed = pro(), clock_ok = env("BLOS_CLOCK").empty(); bool pay = true, lost = false; const size_t TRIAL = 200; // sin licencia, gráfico y alarmas en los primeros 200 datos de cada registro
    auto t = [&](const char* a, const char* b) { return std::string(en ? b : a); };
    int speed = 1, fd = -1; size_t count = 0, alarms = 0, pick = 0; std::string port, buf, file, note; std::deque<std::string> last; std::vector<Channel> ch; FILE* out = nullptr; bool fresh = true;
    auto num = [&](double v) { std::string s = number(v); if (!en) std::replace(s.begin(), s.end(), '.', ','); return s; };
    auto stamp = [](const char* f) { time_t n = time(nullptr); char s[64]; strftime(s, sizeof s, f, gmtime(&n)); return std::string(s); };
    // Ficha del registro: con qué se tomó, qué se descartó y dónde hubo cortes. El CSV queda limpio para la planilla.
    using Clock = std::chrono::steady_clock; Clock::time_point before; double gap_sum = 0; size_t gaps = 0, bad = 0, odd_n = 0; std::string began, previous, cuts, odds, strange, cal;
    auto sheet = [&](const std::string& end) { if (file.empty()) return; if (FILE* f = std::fopen(data_path(file.substr(0, file.size() - 4) + "-ficha.txt").c_str(), "w")) {
        auto row = [&](const std::string& a, const std::string& b) { std::fprintf(f, "%s: %s\n", a.c_str(), b.c_str()); };
        row(t("Registro", "Log"), file); row("Blackline OS", env("BLOS_VERSION")); row(t("Puerto", "Port"), port + " · " + SPEEDS[speed].first + " 8N1"); row(t("Inicio (UTC)", "Start (UTC)"), began); row(t("Fin (UTC)", "End (UTC)"), end.empty() ? t("en curso", "in progress") : end); row(t("Reloj", "Clock"), clock_ok ? t("confirmado", "confirmed") : t("sin confirmar", "not confirmed"));
        row(t("Datos guardados", "Readings saved"), std::to_string(count)); row(t("Renglones ilegibles descartados", "Unreadable lines discarded"), std::to_string(bad)); row(t("Cortes", "Gaps"), std::to_string(gaps)); std::fputs(cuts.c_str(), f); if (!cal.empty()) { row(t("Calibración", "Calibration"), t("el CSV conserva el dato original", "the CSV keeps the original reading")); std::fputs(cal.c_str(), f); } if (odd_n) { row(t("Datos fuera de lo habitual", "Readings out of the usual range"), std::to_string(odd_n)); std::fputs(odds.c_str(), f); } std::fflush(f); fsync(fileno(f)); std::fclose(f); } };
    auto close_port = [&](const std::string& why) { if (fd >= 0) close(fd); fd = -1; if (out) { std::fflush(out); fsync(fileno(out)); std::fclose(out); sheet(stamp("%Y-%m-%dT%H:%M:%SZ")); } out = nullptr; note = why; fresh = true; };
    auto open_port = [&](const std::string& p) {
        fd = open(p.c_str(), O_RDONLY | O_NOCTTY | O_NONBLOCK | O_CLOEXEC); termios c{};
        if (fd < 0 || tcgetattr(fd, &c) < 0) return close_port(t("No se pudo abrir el puerto", "Could not open the port"));
        cfmakeraw(&c); c.c_cflag |= CLOCAL | CREAD; cfsetspeed(&c, SPEEDS[speed].second); tcsetattr(fd, TCSANOW, &c); tcflush(fd, TCIFLUSH);
        file = stamp(clock_ok ? "registro-%Y%m%d-%H%M%S.csv" : "registro-%Y%m%d-%H%M%S-hora-sin-confirmar.csv"); pay = true; lost = false; out = std::fopen(data_path(file).c_str(), "a");
        if (!out) return close_port(t("No se pudo crear el registro", "Could not create the log"));
        std::fputs("fecha_utc;dato;alarma\n", out); port = p; count = alarms = pick = 0; ch.clear(); last.clear(); buf.clear(); note.clear(); fresh = true; gap_sum = 0; gaps = bad = odd_n = 0; cuts.clear(); odds.clear(); strange.clear(); cal.clear(); previous.clear(); began = stamp("%Y-%m-%dT%H:%M:%SZ"); sheet("");
    };
    auto line = [&](std::string s) {
        while (!s.empty() && (s.back() == '\r' || s.back() == ' ')) s.pop_back();
        if (s.empty()) return;
        // velocidad equivocada o ruido: la mayoría de los caracteres no son texto, o hay controles entre ellos
        size_t odd = 0, ctl = 0; for (unsigned char c : s) { bool k = c < 32 && c != '\t'; ctl += k; odd += k || c >= 127; } if (odd * 2 > s.size() || (ctl && odd * 4 > s.size())) { bad++; note = t("Llegan renglones ilegibles: revisá la velocidad. Descartados: ", "Unreadable lines are arriving: check the speed. Discarded: ") + std::to_string(bad); fresh = true; return; }
        std::string q, warn; for (char c : s) { if (c == '"') q += '"'; if ((unsigned char)c >= 32) q += c; }
        if (pay) { auto v = numbers(s); if (v.size() > ch.size()) ch.resize(v.size());
            for (size_t i = 0; i < v.size(); i++) { Channel& c = ch[i]; double x = v[i] * c.gain + c.offset;
                if (Usual u = usual_range(c.last); u.ok && (x < u.from || x > u.to)) { odd_n++; strange = stamp("%H:%M:%S") + "  " + t("valor ", "value ") + std::to_string(i + 1) + " = " + num(x) + t(", lo habitual es de ", ", usual range ") + num(std::round(u.from * 100) / 100) + t(" a ", " to ") + num(std::round(u.to * 100) / 100); if (odd_n <= 200) odds += "  " + strange + "\n"; }
                c.last.push_back(x); if (c.last.size() > 600) c.last.pop_front();
                c.lo = std::min(c.lo, x); c.hi = std::max(c.hi, x); c.sum += x; c.n++; c.out = (c.has_low && x < c.low) || (c.has_high && x > c.high); if (c.out) { warn += (warn.empty() ? "" : " ") + std::to_string(i + 1); } }
            if (!warn.empty()) alarms++; }
        std::string d = stamp("%Y-%m-%dT%H:%M:%SZ"); auto at = Clock::now();
        if (count) { double dt = std::chrono::duration<double>(at - before).count(), usual = gap_sum / double(count); if (count >= 5 && dt > std::max(10.0, 5 * usual)) { gaps++; if (gaps <= 200) cuts += "  " + previous + " → " + d + "\n"; } else gap_sum += dt; }
        before = at; previous = d; int w = std::fprintf(out, "%s;\"%s\";%s\n", d.c_str(), q.c_str(), pay ? warn.c_str() : "-"); // «-»: dato sin control de límites
        if (w < 0 || std::fflush(out)) return close_port(t("No hay lugar para seguir registrando", "No space left to keep logging"));
        count++; if (!licensed && count >= TRIAL && pay) { pay = false; lost = std::any_of(ch.begin(), ch.end(), [](const Channel& c) { return c.has_low || c.has_high; }); ch.clear(); note = t("Terminó la prueba del gráfico y las alarmas. El registro sigue sin límite.", "The chart and alarm trial has ended. Logging goes on with no limit."); }
        last.push_back(d.substr(11, 8) + "   " + q); if (last.size() > (pay ? 5 : 12)) last.pop_front();
        fresh = true;
    };
    auto ready = [&] { char b[2048]; ssize_t r = read(fd, b, sizeof b); if (r == 0 || (r < 0 && errno != EAGAIN)) return close_port(t("El equipo se desconectó; el registro quedó guardado", "The device was disconnected; the log is saved"));
        if (r > 0) buf.append(b, size_t(r));
        for (size_t k; fd >= 0 && (k = buf.find('\n')) != std::string::npos; buf.erase(0, k + 1)) line(buf.substr(0, k));
        if (buf.size() > 4096) buf.clear(); };
    auto show = [&] { if (!fresh) return; fresh = false; View v; v.title = t("Instrumentos", "Instruments");
        if (fd >= 0) { v.lines = {port + "  ·  " + SPEEDS[speed].first + " 8N1  ·  " + std::to_string(count) + t(" datos en ", " readings in ") + file}; v.buttons = {{"stop", t("Detener", "Stop")}};
            if (pay && !ch.empty() && !ch[pick].last.empty()) { Channel& c = ch[pick]; std::string name = t("Valor ", "Value ") + std::to_string(pick + 1); if (ch.size() > 1) v.buttons.push_back({"next", name + " / " + std::to_string(ch.size())});
                v.chart.assign(c.last.begin(), c.last.end()); v.has_low = c.has_low; v.has_high = c.has_high; v.low = c.low; v.high = c.high;
                v.lines.push_back(name + ":  " + num(c.last.back()) + "  ·  " + t("mínimo ", "minimum ") + num(c.lo) + "  ·  " + t("máximo ", "maximum ") + num(c.hi) + "  ·  " + t("promedio ", "average ") + num(std::round(c.sum / double(c.n) * 1000) / 1000) + (gaps ? "  ·  " + t("cortes: ", "gaps: ") + std::to_string(gaps) : "") + (alarms ? "  ·  " + t("fuera de límite: ", "out of limits: ") + std::to_string(alarms) : ""));
                for (size_t i = 0; i < ch.size(); i++) if (ch[i].out) v.alert += (v.alert.empty() ? "" : "  ·  ") + t("Fuera de límite: valor ", "Out of limits: value ") + std::to_string(i + 1) + " = " + num(ch[i].last.back());
                v.input = t("Límites: 18 24   ·   calibración: x * 0,01 + 5", "Limits: 18 24   ·   calibration: x * 0.01 + 5"); }
            if (odd_n && pay) v.lines.push_back(t("Fuera de lo habitual: ", "Out of the usual range: ") + std::to_string(odd_n) + "  ·  " + strange);
            if (lost) v.alert = t("Las alarmas están apagadas: terminó la prueba. Nadie controla los límites.", "Alarms are off: the trial has ended. The limits are not being checked.");
            else if (!licensed && pay && !ch.empty()) v.lines.push_back(t("Prueba: el gráfico y las alarmas se apagan en el dato 200.", "Trial: the chart and alarms turn off at reading 200."));
            v.lines.insert(v.lines.end(), last.begin(), last.end()); if (!note.empty()) v.lines.push_back(note); }
        else { auto l = ports(); v.lines = {l.empty() ? t("No hay equipos conectados. Conectá uno por USB y volvé a abrir este módulo.", "No devices connected. Plug one in by USB and open this module again.") : t("Elegí la velocidad que indica el manual del equipo y el puerto. El módulo sólo lee.", "Choose the speed given in the device manual and the port. The module only reads.")}; if (!note.empty()) v.lines.push_back(note);
            if (!licensed) v.lines.push_back(t("Prueba de Pro: gráfico, promedios y alarmas en los primeros 200 datos de cada registro.", "Pro trial: chart, averages and alarms for the first 200 readings of each log."));
            if (!clock_ok) v.alert = t("La hora del equipo no está confirmada. Ponela en Sistema antes de registrar.", "The device time is not confirmed. Set it in System before logging.");
            v.buttons.push_back({"speed", std::string(SPEEDS[speed].first) + " 8N1"}); for (auto& p : l) v.buttons.push_back({p, p.substr(5)}); }
        v.show(); };
    show();
    return run([&](const Event& e) {
        if (e.kind == "text" && fd >= 0 && pay && pick < ch.size()) { std::string s = e.text; double g, o; if (!s.empty() && (s[0] == 'x' || s[0] == 'X')) { note.clear(); if (formula(s, g, o)) { Channel n; n.gain = g; n.offset = o; ch[pick] = n; cal += "  " + stamp("%H:%M:%S") + "  " + t("valor ", "value ") + std::to_string(pick + 1) + ": " + s + "\n"; note = t("Calibración aplicada desde el próximo dato: ", "Calibration applied from the next reading: ") + s; } else note = t("No se entendió. Ejemplo: x * 0,01 + 5", "Not understood. Example: x * 0.01 + 5"); fresh = true; return; }
            for (char& c : s) if (c == ';' || c == '/') c = ' ';
            auto v = numbers(s); Channel& c = ch[pick]; note.clear(); if (v.empty()) { c.has_low = c.has_high = c.out = false; note = t("Límites quitados", "Limits removed"); } else if (v.size() == 2 && v[0] < v[1]) { c.has_low = c.has_high = true; c.low = v[0]; c.high = v[1]; } else note = t("Escribí dos números, el menor primero", "Type two numbers, the smaller first"); fresh = true; }
        if (e.kind == "button") { if (e.id == "stop") close_port(t("Registro guardado: ", "Log saved: ") + file); else if (e.id == "next") { pick = ch.empty() ? 0 : (pick + 1) % ch.size(); fresh = true; } else if (e.id == "speed") { speed = (speed + 1) % 5; fresh = true; } else if (fd < 0) for (auto& p : ports()) if (p == e.id) open_port(p); } },
        [&] { return fd; }, ready, show);
}
