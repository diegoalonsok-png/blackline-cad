// Módulo de ejemplo para Blackline OS: un contador que recuerda su valor.
#include "blackline.hpp"
#include <fstream>
int main() {
    using namespace blackline;
    const bool en = english(); int n = 0; std::string note;
    std::ifstream(data_path("contador.txt")) >> n; // carpeta propia del módulo (permiso «data»)
    auto show = [&] {
        View v; v.title = en ? "My module" : "Mi módulo";
        v.lines = {(en ? "Count: " : "Cuenta: ") + std::to_string(n)}; if (!note.empty()) v.lines.push_back(note);
        v.buttons = {{"mas", "+1"}, {"cero", en ? "Reset" : "A cero"}}; v.input = en ? "Type a number to add" : "Escribí un número para sumar";
        v.show();
    };
    show();
    return run([&](const Event& e) {
        note.clear();
        if (e.id == "mas") n++;
        if (e.id == "cero") n = 0;
        if (e.kind == "text") { char* end = nullptr; long k = std::strtol(e.text.c_str(), &end, 10); if (end != e.text.c_str() && k > -100000 && k < 100000) n += int(k); else note = en ? "That is not a number" : "Eso no es un número"; }
        std::ofstream(data_path("contador.txt")) << n; show();
    });
}
