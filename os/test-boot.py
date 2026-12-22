#!/usr/bin/env python3
"""Arranca la imagen en QEMU, la maneja como una persona y comprueba el resultado. Uso: test-boot.py [arquitectura] [carpeta de capturas]"""
import atexit, json, os, re, socket, subprocess, sys, time
arch = sys.argv[1] if len(sys.argv) > 1 else os.uname().machine
shots = sys.argv[2] if len(sys.argv) > 2 else 'out/capturas'
here = os.path.dirname(os.path.abspath(__file__)); out = f'{here}/out/{arch}'; shots = os.path.abspath(shots); os.makedirs(shots, exist_ok=True)

class VM:
    def __init__(self, name, res, extra=(), iso=False, touch=False, append='', nic=False):
        self.log = f'{out}/{name}.log'; self.sock = f'/tmp/blos-{os.getpid()}-{name}.sock'; w, h = res
        for f in (self.log, self.sock):
            if os.path.exists(f): os.unlink(f)
        con = 'ttyAMA0' if arch == 'aarch64' else 'ttyS0'
        base = ['qemu-system-aarch64', '-M', 'virt', '-cpu', 'max'] if arch == 'aarch64' else ['qemu-system-x86_64', '-M', 'q35']
        if os.access('/dev/kvm', os.W_OK) and arch == os.uname().machine: base += ['-enable-kvm', '-cpu', 'host']
        boot = ['-cdrom', f'{out}/blackline-os-{arch}.iso'] if iso else ['-kernel', f'{out}/vmlinuz', '-initrd', f'{out}/initramfs.zst', '-append', f'console={con} loglevel=6 panic=5 {append}']
        gpu = ['-vga', 'std'] if iso and arch != 'aarch64' else ['-vga', 'none', '-device', f'virtio-gpu-pci,xres={w},yres={h}'] if arch != 'aarch64' else ['-device', 'virtio-gpu-pci' + (f',xres={w},yres={h}' if w else '')]
        inp = ['-device', 'virtio-keyboard-pci'] + (['-device', 'virtio-tablet-pci'] if touch else ['-device', 'virtio-mouse-pci'])
        self.p = subprocess.Popen(base + ['-m', '512', '-smp', '2', '-display', 'none', '-serial', f'file:{self.log}', '-qmp', f'unix:{self.sock},server,nowait', *(['-nic', 'user,model=virtio-net-pci'] if nic else ['-nic', 'none']), '-no-reboot'] + boot + gpu + inp + list(extra))
        atexit.register(self.p.kill)
        for _ in range(100):
            try: self.s = socket.socket(socket.AF_UNIX); self.s.connect(self.sock); break
            except OSError: time.sleep(.1)
        self.f = self.s.makefile('rw'); self.f.readline(); self.q('qmp_capabilities')
    def q(self, c, **a):
        self.f.write(json.dumps({'execute': c, 'arguments': a}) + '\n'); self.f.flush()
        while True:
            r = json.loads(self.f.readline())
            if 'return' in r or 'error' in r: return r
    def text(self): return open(self.log, errors='replace').read()
    def wait(self, pat, t=180):
        end = time.time() + t
        while time.time() < end:
            if re.search(pat, self.text()): return True
            if self.p.poll() is not None: break
            time.sleep(.3)
        raise SystemExit(f'FALLA: no apareció «{pat}»\n' + self.text()[-3000:])
    def keys(self, s):
        names = {' ': 'spc', '\n': 'ret', ',': 'comma', '.': 'dot'}
        for ch in s: self.q('send-key', keys=[{'type': 'qcode', 'data': names.get(ch, ch)}], **{'hold-time': 30}); time.sleep(.09)
        time.sleep(.6)
    def key(self, k): self.q('send-key', keys=[{'type': 'qcode', 'data': k}]); time.sleep(.6)
    def tap(self, x, y):
        self.q('input-send-event', events=[{'type': 'abs', 'data': {'axis': 'x', 'value': int(x * 32767)}}, {'type': 'abs', 'data': {'axis': 'y', 'value': int(y * 32767)}}]); time.sleep(.2)
        for d in (True, False): self.q('input-send-event', events=[{'type': 'btn', 'data': {'down': d, 'button': 'left'}}]); time.sleep(.2)
        time.sleep(.6)
    def shot(self, n):
        time.sleep(.8); p = f'{shots}/{n}.png'; r = self.q('screendump', filename=p, format='png'); assert 'error' not in r, r; return p
    def usual(self, p):
        """La barra superior de Blackline OS es #111216 y el lienzo, #0d0f12."""
        from PIL import Image
        i = Image.open(p).convert('RGB'); w, h = i.size; return i.getpixel((w // 2, h // 90)) == (0x11, 0x12, 0x16)
    def end(self, t=40):
        try: self.p.wait(t)
        except subprocess.TimeoutExpired: self.p.kill(); raise SystemExit('FALLA: el equipo no se apagó\n' + self.text()[-1500:])

if __name__ == '__main__':
    disk = f'{out}/datos.img'; subprocess.run(['truncate', '-s', '64M', disk], check=True); subprocess.run(['rm', '-rf', f'{out}/semilla'], check=True); s = f'{out}/semilla'; os.makedirs(f'{s}/modulos/sonda'); os.makedirs(f'{s}/notas'); open(f'{s}/notas/secreto.txt', 'w').write('x')
    subprocess.run(['install', '-m755', f'{here}/target/{arch}-unknown-linux-gnu/release/sonda', f'{s}/modulos/sonda/sonda'], check=True); open(f'{s}/modulos/sonda/module.json', 'w').write('{"id":"sonda","name":{"es":"Sonda"},"summary":{"es":"Prueba"},"version":"1","exec":"sonda","plan":"free","permissions":["data"]}')
    subprocess.run(['mkfs.ext4', '-q', '-F', '-L', 'BLOSDATA', '-d', s, disk], check=True)
    d = ['-drive', f'file={disk},if=virtio,format=raw']; t0 = time.time()
    v = VM('apaisado', (1280, 800), d, nic=True); v.wait(r'pantalla 1280x800 · 3 módulos'); print(f'arranque hasta la interfaz: {time.time() - t0:.1f} s')
    assert re.search(r'interfaces de red: .*(eth|en)', v.text()), 'la máquina de prueba debe tener placa de red'
    v.shot('inicio'); v.keys('nota\n'); v.keys('obra de la calle lima\nrevisar replanteo'); v.shot('nota'); v.key('esc'); v.key('esc')
    v.keys('unidades\n'); v.wait('módulo unidades iniciado'); v.keys('3.048\n'); v.shot('modulo'); v.key('esc'); v.key('esc'); v.keys('superficies\n'); v.shot('cuenta'); v.keys('sistema\n'); v.shot('sistema')
    v.keys('sonda\n'); v.wait('módulo sonda iniciado'); v.shot('aislamiento'); v.key('esc'); v.key('esc')
    v.keys('apagar\n'); v.wait('blos: apagado'); v.end()
    got = subprocess.run(['debugfs', '-R', 'cat "/notas/Nota 1.txt"', disk], capture_output=True, text=True).stdout
    assert got == 'obra de la calle lima\nrevisar replanteo', repr(got); assert 'Kernel panic' not in v.text() and 'inesperada' not in v.text(); r = subprocess.run(['debugfs', '-R', 'cat /modulos-datos/sonda/resultado.txt', disk], capture_output=True, text=True).stdout; print(r); assert r.count('BLOQUEADO') == 7 and 'PERMITIDO' not in r and 'propia: escribe' in r, r
    print('la nota quedó guardada en el disco y el equipo se apagó bien')
    v = VM('vertical', (720, 1440), touch=True, append='blos.nodata'); v.wait(r'pantalla 720x1440'); v.shot('telefono'); v.tap(.75, .955); v.shot('telefono-sistema'); v.keys('apagar\n'); v.wait('blos: apagado'); v.end(); print('pantalla vertical: bien')
    if os.path.exists(f'{out}/blackline-os-{arch}.iso'):
        if arch == 'x86_64':
            v = VM('iso', (0, 0), iso=True); time.sleep(5)
            for _ in range(60):
                p = v.shot('iso')
                if os.path.getsize(p) > 25000 and v.usual(p): break
                time.sleep(2)
            else: raise SystemExit('FALLA: la ISO no llegó a la interfaz')
            v.q('quit'); v.p.wait(); print('ISO (BIOS): arranca hasta la interfaz')
        fw = next((f for f in (['/usr/share/qemu-efi-aarch64/QEMU_EFI.fd'] if arch == 'aarch64' else ['/usr/share/ovmf/OVMF.fd', '/usr/share/qemu/OVMF.fd']) if os.path.exists(f)), None)
        if fw:
            v = VM('uefi', (0, 0), ['-bios', fw], iso=True)
            for _ in range(80):
                p = v.shot('iso-uefi')
                if os.path.getsize(p) > 25000 and v.usual(p): break
                time.sleep(2)
            else: raise SystemExit('FALLA: la ISO no llegó a la interfaz con UEFI')
            v.q('quit'); print('ISO (UEFI): arranca hasta la interfaz')
    print('OK')
