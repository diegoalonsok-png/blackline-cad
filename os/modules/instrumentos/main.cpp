// Registro de instrumentos: lee renglones de un puerto serie y los guarda con fecha en CSV. Sólo lee; nunca envía órdenes al equipo.
// Con Pro agrega gráfico, mínimo, máximo, promedio y alarmas por límites.
#include "../../sdk/blackline.hpp"
#include <algorithm>
#include <cerrno>
#include <cmath>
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
struct Channel { std::deque<double> last; double lo = INFINITY, hi = -INFINITY, sum = 0; size_t n = 0; bool has_low = false, has_high = false, out = false; double low = 0, high = 0; };
int main() {
    const bool en = english(), pay = pro(); auto t = [&](const char* a, const char* b) { return std::string(en ? b : a); };
    int speed = 1, fd = -1; size_t count = 0, alarms = 0, pick = 0; std::string port, buf, file, note; std::deque<std::string> last; std::vector<Channel> ch; FILE* out = nullptr; bool fresh = true;
    auto num = [&](double v) { std::string s = number(v); if (!en) std::replace(s.begin(), s.end(), '.', ','); return s; };
    auto stamp = [](const char* f) { time_t n = time(nullptr); char s[64]; strftime(s, sizeof s, f, gmtime(&n)); return std::string(s); };
    auto close_port = [&](const std::string& why) { if (fd >= 0) close(fd); fd = -1; if (out) { std::fflush(out); fsync(fileno(out)); std::fclose(out); } out = nullptr; note = why; fresh = true; };
    auto open_port = [&](const std::string& p) {
        fd = open(p.c_str(), O_RDONLY | O_NOCTTY | O_NONBLOCK | O_CLOEXEC); termios c{};
        if (fd < 0 || tcgetattr(fd, &c) < 0) return close_port(t("No se pudo abrir el puerto", "Could not open the port"));
        cfmakeraw(&c); c.c_cflag |= CLOCAL | CREAD; cfsetspeed(&c, SPEEDS[speed].second); tcsetattr(fd, TCSANOW, &c); tcflush(fd, TCIFLUSH);
        file = stamp("registro-%Y%m%d-%H%M%S.csv"); out = std::fopen(data_path(file).c_str(), "a");
        if (!out) return close_port(t("No se pudo crear el registro", "Could not create the log"));
        std::fputs(pay ? "fecha_utc;dato;alarma\n" : "fecha_utc;dato\n", out); port = p; count = alarms = pick = 0; ch.clear(); last.clear(); buf.clear(); note.clear(); fresh = true;
    };
    auto line = [&](std::string s) {
        while (!s.empty() && (s.back() == '\r' || s.back() == ' ')) s.pop_back();
        if (s.empty()) return;
        std::string q, warn; for (char c : s) { if (c == '"') q += '"'; if ((unsigned char)c >= 32) q += c; }
        if (pay) { auto v = numbers(s); if (v.size() > ch.size()) ch.resize(v.size());
            for (size_t i = 0; i < v.size(); i++) { Channel& c = ch[i]; double x = v[i]; c.last.push_back(x); if (c.last.size() > 600) c.last.pop_front();
                c.lo = std::min(c.lo, x); c.hi = std::max(c.hi, x); c.sum += x; c.n++; c.out = (c.has_low && x < c.low) || (c.has_high && x > c.high); if (c.out) { warn += (warn.empty() ? "" : " ") + std::to_string(i + 1); } }
            if (!warn.empty()) alarms++; }
        std::string d = stamp("%Y-%m-%dT%H:%M:%SZ"); int w = pay ? std::fprintf(out, "%s;\"%s\";%s\n", d.c_str(), q.c_str(), warn.c_str()) : std::fprintf(out, "%s;\"%s\"\n", d.c_str(), q.c_str());
        if (w < 0 || std::fflush(out)) return close_port(t("No hay lugar para seguir registrando", "No space left to keep logging"));
        count++; last.push_back(d.substr(11, 8) + "   " + q); if (last.size() > (pay ? 5 : 12)) last.pop_front();
        fresh = true;
    };
    auto ready = [&] { char b[2048]; ssize_t r = read(fd, b, sizeof b); if (r == 0 || (r < 0 && errno != EAGAIN)) return close_port(t("El equipo se desconectó; el registro quedó guardado", "The device was disconnected; the log is saved"));
        if (r > 0) buf.append(b, size_t(r));
        for (size_t k; fd >= 0 && (k = buf.find('\n')) != std::string::npos; buf.erase(0, k + 1)) line(buf.substr(0, k));
        if (buf.size() > 4096) buf.clear(); };
    auto show = [&] { if (!fresh) return; fresh = false; View v; v.title = t("Instrumentos", "Instruments");
        if (fd >= 0) { v.lines = {port + "  ·  " + SPEEDS[speed].first + " 8N1  ·  " + std::to_string(count) + t(" datos en ", " readings in ") + file}; v.buttons = {{"stop", t("Detener", "Stop")}};
            if (pay && !ch.empty()) { Channel& c = ch[pick]; std::string name = t("Valor ", "Value ") + std::to_string(pick + 1); if (ch.size() > 1) v.buttons.push_back({"next", name + " / " + std::to_string(ch.size())});
                v.chart.assign(c.last.begin(), c.last.end()); v.has_low = c.has_low; v.has_high = c.has_high; v.low = c.low; v.high = c.high;
                v.lines.push_back(name + ":  " + num(c.last.back()) + "  ·  " + t("mínimo ", "minimum ") + num(c.lo) + "  ·  " + t("máximo ", "maximum ") + num(c.hi) + "  ·  " + t("promedio ", "average ") + num(std::round(c.sum / double(c.n) * 1000) / 1000) + (alarms ? "  ·  " + std::to_string(alarms) + t(" datos fuera de límite", " readings out of limits") : ""));
                for (size_t i = 0; i < ch.size(); i++) if (ch[i].out) v.alert += (v.alert.empty() ? "" : "  ·  ") + t("Fuera de límite: valor ", "Out of limits: value ") + std::to_string(i + 1) + " = " + num(ch[i].last.back());
                v.input = t("Límites del valor en pantalla: mínimo y máximo, por ejemplo 18 24", "Limits for the value on screen: minimum and maximum, for example 18 24"); }
            v.lines.insert(v.lines.end(), last.begin(), last.end()); if (!note.empty()) v.lines.push_back(note); }
        else { auto l = ports(); v.lines = {l.empty() ? t("No hay equipos conectados. Conectá uno por USB y volvé a abrir este módulo.", "No devices connected. Plug one in by USB and open this module again.") : t("Elegí la velocidad que indica el manual del equipo y el puerto. El módulo sólo lee.", "Choose the speed given in the device manual and the port. The module only reads.")}; if (!note.empty()) v.lines.push_back(note);
            if (!pay) v.lines.push_back(t("Gráfico, mínimo, máximo, promedio y alarmas: incluidos en Pro.", "Chart, minimum, maximum, average and alarms: included in Pro."));
            v.buttons.push_back({"speed", std::string(SPEEDS[speed].first) + " 8N1"}); for (auto& p : l) v.buttons.push_back({p, p.substr(5)}); }
        v.show(); };
    show();
    return run([&](const Event& e) {
        if (e.kind == "text" && fd >= 0 && pay && pick < ch.size()) { std::string s = e.text; for (char& c : s) if (c == ';' || c == '/') c = ' ';
            auto v = numbers(s); Channel& c = ch[pick]; note.clear(); if (v.empty()) { c.has_low = c.has_high = c.out = false; note = t("Límites quitados", "Limits removed"); } else if (v.size() == 2 && v[0] < v[1]) { c.has_low = c.has_high = true; c.low = v[0]; c.high = v[1]; } else note = t("Escribí dos números, el menor primero", "Type two numbers, the smaller first"); fresh = true; }
        if (e.kind == "button") { if (e.id == "stop") close_port(t("Registro guardado: ", "Log saved: ") + file); else if (e.id == "next") { pick = ch.empty() ? 0 : (pick + 1) % ch.size(); fresh = true; } else if (e.id == "speed") { speed = (speed + 1) % 5; fresh = true; } else if (fd < 0) for (auto& p : ports()) if (p == e.id) open_port(p); } },
        [&] { return fd; }, ready, show);
}
