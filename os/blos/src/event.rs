/// Lo que la persona hace, venga de evdev o del navegador.
#[derive(Debug, Clone, PartialEq)]
pub enum Event { Char(char), Enter, Back, Esc, Tab, Up, Down, Left, Right, Move(i32, i32), Press(i32, i32), Release(i32, i32), Scroll(i32), Lock, Quit, Find, Menu, Nav(i32, i32) }
