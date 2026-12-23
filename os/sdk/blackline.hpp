// Kit de módulos de Blackline OS en C++17. Un solo archivo, sin dependencias.
// El módulo escribe vistas y recibe eventos; el sistema dibuja. Ver modules/instrumentos/main.cpp.
#pragma once
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <map>
#include <poll.h>
#include <string>
#include <unistd.h>
#include <vector>
namespace blackline {
inline std::string env(const char* n) { const char* v = std::getenv(n); return v ? v : ""; }
inline bool english() { return env("BLOS_LANG") == "en"; }
/// Carpeta propia del módulo (permiso "data") y puertos de instrumentos (permiso "serial").
inline std::string data_path(const std::string& file) { return env("BLOS_DATA") + "/" + file; }
inline std::vector<std::string> ports() { std::vector<std::string> v; std::string s; for (char c : env("BLOS_SERIAL") + ":") { if (c != ':') s += c; else if (!s.empty()) { v.push_back(s); s.clear(); } } return v; }
inline std::string quote(const std::string& s) {
    std::string o = "\""; char b[8];
    for (unsigned char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += char(c); } else if (c < 32 || c == 127) { std::snprintf(b, sizeof b, "\\u%04x", c); o += b; } else o += char(c); }
    return o + "\"";
}
/// Verdadero si el equipo tiene la licencia Pro activa.
inline bool pro() { return env("BLOS_PRO") == "1"; }
inline std::string number(double v) { char b[32]; std::snprintf(b, sizeof b, "%.10g", v); return b; }
struct View {
    std::vector<double> chart; bool has_low = false, has_high = false; double low = 0, high = 0; std::string alert; // gráfico y aviso en rojo, opcionales
    std::string title; std::vector<std::string> lines; std::vector<std::pair<std::string, std::string>> buttons; std::string input;
    void show() const {
        std::string o = "{\"title\":" + quote(title) + ",\"lines\":["; for (size_t i = 0; i < lines.size(); i++) o += (i ? "," : "") + quote(lines[i]);
        o += "],\"buttons\":["; for (size_t i = 0; i < buttons.size(); i++) o += std::string(i ? "," : "") + "{\"id\":" + quote(buttons[i].first) + ",\"label\":" + quote(buttons[i].second) + "}"; o += "]";
        if (!input.empty()) o += ",\"input\":" + quote(input);
        if (!alert.empty()) o += ",\"alert\":" + quote(alert);
        if (!chart.empty()) {
            o += ",\"chart\":{\"values\":["; for (size_t i = 0; i < chart.size(); i++) o += (i ? "," : "") + number(chart[i]);
            o += "]"; if (has_low) o += ",\"low\":" + number(low);
            if (has_high) o += ",\"high\":" + number(high);
            o += "}";
        }
        o += "}\n"; std::fwrite(o.data(), 1, o.size(), stdout); std::fflush(stdout);
    }
};
struct Event { std::string kind, id, text; };
/// Lee un objeto JSON plano de cadenas, que es lo que envía el sistema.
inline Event parse(const std::string& s) {
    std::map<std::string, std::string> m; std::string key; bool have = false; size_t i = 0;
    auto put = [](std::string& o, unsigned c) { if (c < 0x80) o += char(c); else if (c < 0x800) { o += char(0xc0 | c >> 6); o += char(0x80 | (c & 63)); } else { o += char(0xe0 | c >> 12); o += char(0x80 | (c >> 6 & 63)); o += char(0x80 | (c & 63)); } };
    while (i < s.size()) { if (s[i++] != '"') continue; std::string t;
        while (i < s.size() && s[i] != '"') { if (s[i] != '\\') { t += s[i++]; continue; } if (++i >= s.size()) break; char c = s[i++]; if (c == 'u' && i + 4 <= s.size()) { put(t, unsigned(std::strtoul(s.substr(i, 4).c_str(), nullptr, 16))); i += 4; } else t += c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c; }
        i++; if (!have) key = t; else m[key] = t; have = !have; }
    return {m["event"], m["id"], m["text"]};
}
/// Espera eventos; `also` agrega un descriptor propio (un puerto, por ejemplo) y `tick` corre cada `ms`.
inline int run(std::function<void(const Event&)> on, std::function<int()> also = {}, std::function<void()> ready = {}, std::function<void()> tick = {}, int ms = 250) {
    std::string buf; char b[4096];
    for (;;) { pollfd p[2] = {{0, POLLIN, 0}, {also ? also() : -1, POLLIN, 0}}; int n = poll(p, 2, tick ? ms : -1); if (n < 0) continue;
        if (p[1].revents && ready) ready();
        if (p[0].revents) { ssize_t r = read(0, b, sizeof b); if (r <= 0) return 0; buf.append(b, size_t(r)); for (size_t k; (k = buf.find('\n')) != std::string::npos; buf.erase(0, k + 1)) on(parse(buf.substr(0, k))); }
        if (tick) tick(); }
}
}
