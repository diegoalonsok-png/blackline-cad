// Registro de instrumentos: lee renglones de un puerto serie y los guarda con fecha en CSV. Sólo lee; nunca envía órdenes al equipo.
#include "../../sdk/blackline.hpp"
#include <cerrno>
#include <ctime>
#include <deque>
#include <fcntl.h>
#include <termios.h>
using namespace blackline;
static const std::pair<const char*, speed_t> SPEEDS[] = {{"4800", B4800}, {"9600", B9600}, {"19200", B19200}, {"57600", B57600}, {"115200", B115200}};
int main() {
    const bool en = english(); auto t = [&](const char* a, const char* b) { return std::string(en ? b : a); };
    int speed = 1, fd = -1; size_t count = 0; std::string port, buf, file, note; std::deque<std::string> last; FILE* out = nullptr; bool fresh = true;
    auto close_port = [&](const std::string& why) { if (fd >= 0) close(fd); fd = -1; if (out) { std::fflush(out); fsync(fileno(out)); std::fclose(out); } out = nullptr; note = why; fresh = true; };
    auto open_port = [&](const std::string& p) {
        fd = open(p.c_str(), O_RDONLY | O_NOCTTY | O_NONBLOCK | O_CLOEXEC); termios c{};
        if (fd < 0 || tcgetattr(fd, &c) < 0) return close_port(t("No se pudo abrir el puerto", "Could not open the port"));
        cfmakeraw(&c); c.c_cflag |= CLOCAL | CREAD; cfsetspeed(&c, SPEEDS[speed].second); tcsetattr(fd, TCSANOW, &c); tcflush(fd, TCIFLUSH);
        time_t n = time(nullptr); char s[64]; strftime(s, sizeof s, "registro-%Y%m%d-%H%M%S.csv", gmtime(&n)); file = s; out = std::fopen(data_path(file).c_str(), "a");
        if (!out) return close_port(t("No se pudo crear el registro", "Could not create the log"));
        std::fputs("fecha_utc;dato\n", out); port = p; count = 0; last.clear(); buf.clear(); note.clear(); fresh = true;
    };
    auto line = [&](std::string s) {
        while (!s.empty() && (s.back() == '\r' || s.back() == ' ')) s.pop_back();
        if (s.empty()) return;
        std::string q; for (char c : s) { if (c == '"') q += '"'; if ((unsigned char)c >= 32) q += c; }
        time_t n = time(nullptr); char d[32]; strftime(d, sizeof d, "%Y-%m-%dT%H:%M:%SZ", gmtime(&n));
        if (std::fprintf(out, "%s;\"%s\"\n", d, q.c_str()) < 0 || std::fflush(out)) return close_port(t("No hay lugar para seguir registrando", "No space left to keep logging"));
        count++; last.push_back(std::string(d + 11, 8) + "   " + q); if (last.size() > 12) last.pop_front(); fresh = true;
    };
    auto ready = [&] { char b[2048]; ssize_t r = read(fd, b, sizeof b); if (r == 0 || (r < 0 && errno != EAGAIN)) return close_port(t("El equipo se desconectó; el registro quedó guardado", "The device was disconnected; the log is saved"));
        if (r > 0) buf.append(b, size_t(r));
        for (size_t k; fd >= 0 && (k = buf.find('\n')) != std::string::npos; buf.erase(0, k + 1)) line(buf.substr(0, k));
        if (buf.size() > 4096) buf.clear(); };
    auto show = [&] { if (!fresh) return; fresh = false; View v; v.title = t("Instrumentos", "Instruments");
        if (fd >= 0) { v.lines = {port + "  ·  " + SPEEDS[speed].first + " 8N1  ·  " + std::to_string(count) + t(" datos en ", " readings in ") + file}; v.lines.insert(v.lines.end(), last.begin(), last.end()); v.buttons = {{"stop", t("Detener", "Stop")}}; }
        else { auto l = ports(); v.lines = {l.empty() ? t("No hay equipos conectados. Conectá uno por USB y volvé a abrir este módulo.", "No devices connected. Plug one in by USB and open this module again.") : t("Elegí la velocidad que indica el manual del equipo y el puerto. El módulo sólo lee.", "Choose the speed given in the device manual and the port. The module only reads.")}; if (!note.empty()) v.lines.push_back(note);
            v.buttons.push_back({"speed", std::string(SPEEDS[speed].first) + " 8N1"}); for (auto& p : l) v.buttons.push_back({p, p.substr(5)}); }
        v.show(); };
    show();
    return run([&](const Event& e) { if (e.kind == "button") { if (e.id == "stop") close_port(t("Registro guardado: ", "Log saved: ") + file); else if (e.id == "speed") { speed = (speed + 1) % 5; fresh = true; } else if (fd < 0) for (auto& p : ports()) if (p == e.id) open_port(p); } },
        [&] { return fd; }, ready, show);
}
