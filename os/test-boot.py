#!/usr/bin/env python3
"""Arranca la imagen en QEMU, la maneja como una persona y comprueba el resultado. Uso: test-boot.py [x86_64|i686|aarch64|raspi] [carpeta de capturas]"""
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
        base = ['qemu-system-aarch64', '-M', 'virt', '-cpu', 'max'] if arch == 'aarch64' else [os.environ.get('QEMU_VIEJO', 'qemu-system-i386'), '-M', 'pc', '-cpu', os.environ.get('CPU_VIEJA', 'pentium2')] if arch == 'i686' else ['qemu-system-x86_64', '-M', 'q35']
        if os.access('/dev/kvm', os.W_OK) and arch == os.uname().machine: base += ['-enable-kvm', '-cpu', 'host']
        boot = ['-cdrom', f'{out}/blackline-os-{arch}.iso'] if iso else ['-kernel', f'{out}/vmlinuz', '-initrd', f'{out}/initramfs.zst', '-append', f'console={con} loglevel=6 panic=5 {append}']
        if iso == 'disco': boot = []
        gpu = ['-vga', 'std'] if iso and arch != 'aarch64' else ['-vga', 'none', '-device', f'virtio-gpu-pci,xres={w},yres={h}'] if arch != 'aarch64' else ['-device', 'virtio-gpu-pci' + (f',xres={w},yres={h}' if w else '')]
        inp = ['-device', 'virtio-keyboard-pci'] + (['-device', 'virtio-tablet-pci'] if touch else ['-device', 'virtio-mouse-pci'])
        if arch == 'raspi':
            base = ['qemu-system-aarch64', '-M', 'raspi3b']; gpu = []; inp = ['-device', 'usb-kbd', '-device', 'usb-mouse']; nic = None
            boot = ['-kernel', f'{out}/vmlinuz', '-initrd', f'{out}/initramfs.zst', '-dtb', f'{out}/boot/bcm2710-rpi-3-b.dtb', '-append', f'console=ttyAMA1,115200 console=ttyAMA0,115200 loglevel=6 {append}']
        self.p = subprocess.Popen(base + ['-m', '1024' if arch == 'raspi' else '256' if arch == 'i686' else '512', '-smp', '4' if arch == 'raspi' else '1' if arch == 'i686' else '2', '-display', 'none', '-serial', f'file:{self.log}', '-qmp', f'unix:{self.sock},server,nowait', *([] if nic is None else ['-nic', 'user,model=virtio-net-pci'] if nic else ['-nic', 'none']), '-no-reboot'] + boot + gpu + inp + list(extra))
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
        for ch in s: self.q('send-key', keys=[{'type': 'qcode', 'data': names.get(ch, ch)}], **{'hold-time': 120 if arch == 'raspi' else 30}); time.sleep(.3 if arch == 'raspi' else .45 if arch == 'i686' else .09)
        time.sleep(.6)
    def key(self, k): self.q('send-key', keys=[{'type': 'qcode', 'data': k}]); time.sleep(.6)
    def tap(self, x, y):
        self.q('input-send-event', events=[{'type': 'abs', 'data': {'axis': 'x', 'value': int(x * 32767)}}, {'type': 'abs', 'data': {'axis': 'y', 'value': int(y * 32767)}}]); time.sleep(.2)
        for d in (True, False): self.q('input-send-event', events=[{'type': 'btn', 'data': {'down': d, 'button': 'left'}}]); time.sleep(.2)
        time.sleep(.6)
    def shot(self, n):
        time.sleep(.8); p = f'{shots}/{n}.png'; r = self.q('screendump', filename=p, format='png'); assert 'error' not in r, r; return p
    def usual(self, p):
        """Las esquinas de la portada: el fondo Relieve arranca en #0b1a26 y termina en violeta oscuro. Ni el menú de arranque ni la consola tienen esos colores."""
        from PIL import Image
        i = Image.open(p).convert('RGB'); w, h = i.size; n = len(i.resize((160, 100)).getcolors(16000)); r, g, b = i.resize((1, 1)).getpixel((0, 0)); return n > 1500 and b > r + 14 and g > r and b < 110
    def end(self, t=40):
        try: self.p.wait(t)
        except subprocess.TimeoutExpired: self.p.kill(); raise SystemExit('FALLA: el equipo no se apagó\n' + self.text()[-1500:])

def usual(name, extra, iso, shot):
    v = VM(name, (0, 0), extra, iso=iso)
    for _ in range(90):
        p = v.shot(shot)
        if os.path.getsize(p) > 25000 and v.usual(p): return v
        time.sleep(2)
    raise SystemExit(f'FALLA: {name} no llegó a la interfaz')
def mt(*a): return subprocess.run(a, capture_output=True, env={**os.environ, 'MTOOLS_SKIP_CHECK': '1'})
def install(fw):
    """Instala desde la ISO en un disco vacío, lo arranca sin la ISO y comprueba que los datos siguen."""
    disk = f'{out}/instalado.img'; open(disk, 'wb').truncate(0); os.truncate(disk, 3 << 30); d = ['-bios', fw, '-drive', f'file={disk},if=virtio,format=raw']; data = f'{disk}@@{(2048 + (300 << 11)) * 512}'
    v = usual('instalar', d, True, 'instalar-0'); v.keys('nota\n'); v.keys('viaja al disco'); v.key('esc'); v.key('esc'); v.keys('instalar\n'); time.sleep(1); v.shot('instalar-1'); v.key('tab'); v.key('ret'); time.sleep(1); v.keys('hola\n'); time.sleep(2)
    assert not any(open(disk, 'rb').read(1 << 20)), 'sin la palabra exacta no se toca el disco'; v.keys('borrar'); time.sleep(.5); v.shot('instalar-2'); v.key('ret')
    for _ in range(90):
        time.sleep(1)
        if mt('mtype', '-i', data, '::/notas/Nota 1.txt').stdout == b'viaja al disco': break
    else: v.shot('instalar-3'); raise SystemExit('FALLA: la instalación no terminó')
    time.sleep(3); v.shot('instalar-3'); v.q('quit'); v.p.wait(); chk = subprocess.run(['sfdisk', '--verify', disk], capture_output=True, text=True); assert chk.returncode == 0 and not chk.stderr, chk.stderr
    v = usual('instalado', d, 'disco', 'instalado-0'); v.keys('sistema\n'); time.sleep(1.5); v.shot('instalado-1'); v.keys('nota\n'); v.keys('desde el disco'); v.key('esc'); v.keys('apagar\n'); v.p.wait(60)
    assert mt('mtype', '-i', data, '::/notas/Nota 2.txt').stdout == b'desde el disco', 'el sistema instalado guarda en su disco'; print('instalación en disco: arranca solo y conserva los datos')
    # actualizar con el medio nuevo: cambia el sistema y no toca los datos
    esp = f'{disk}@@{2048 * 512}'; open(f'{out}/viejo', 'w').write('0.0.1'); subprocess.run(['mcopy', '-o', '-i', esp, f'{out}/viejo', '::/blackline/instalado'], check=True, env={**os.environ, 'MTOOLS_SKIP_CHECK': '1'}); subprocess.run(['mcopy', '-o', '-i', esp, f'{out}/viejo', '::/blackline/vmlinuz'], check=True, env={**os.environ, 'MTOOLS_SKIP_CHECK': '1'})
    pen = f'{out}/pendrive-iso.img'; note = mt('mtype', '-i', data, '::/notas/Nota 2.txt').stdout; v = usual('actualizar', [*d, '-device', 'qemu-xhci', '-drive', f'file={pen},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p,bootindex=0'], 'disco', 'actualizar-0'); v.keys('notas\n'); v.shot('actualizar-notas'); v.keys('nota\n'); v.keys('del pendrive'); v.key('esc'); v.key('esc'); v.keys('instalar\n'); time.sleep(1); v.shot('actualizar-1'); v.key('tab'); v.key('ret'); time.sleep(.5); v.shot('actualizar-2'); v.key('ret'); time.sleep(4); v.shot('actualizar-3')
    for _ in range(90):
        time.sleep(1); old = mt('mtype', '-i', esp, '::/blackline/instalado').stdout
        if old not in (b'0.0.1', b''): break
    else: v.shot('actualizar-3'); raise SystemExit('FALLA: la actualización no terminó')
    time.sleep(3); v.shot('actualizar-3'); v.q('quit'); v.p.wait(); mt('mdel', '-i', esp, '::/NvVars') # memoria del firmware emulado: recuerda el pendrive que ya no está
    v = usual('actualizado', d, 'disco', 'actualizado'); v.q('quit'); v.p.wait()
    assert mt('mtype', '-i', data, '::/notas/Nota 2.txt').stdout == note; assert b'Nota 3' not in mt('mdir', '-b', '-i', data, '::/notas').stdout, 'el pendrive no escribe en el disco del equipo'; print('actualización: cambia el sistema y conserva los datos')
def stick(fw):
    """La ISO grabada en un pendrive más grande crea sola su espacio de datos, lo conserva y sigue arrancando. Con otro pendrive hace y repone la copia."""
    pen = f'{out}/pendrive-iso.img'; subprocess.run(['cp', f'{out}/blackline-os-{arch}.iso', pen], check=True); os.truncate(pen, 1 << 30); other = f'{out}/comun.img'; open(other, 'wb').truncate(0); os.truncate(other, 64 << 20); subprocess.run(['mkfs.vfat', '-F', '32', '-n', 'COMUN', other], check=True, stdout=subprocess.DEVNULL)
    def boot(name, extra, shot): return usual(name, [*extra, '-device', 'qemu-xhci', '-drive', f'file={pen},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p,bootindex=0', '-drive', f'file={other},if=none,id=q,format=raw', '-device', 'usb-storage,drive=q'], 'disco', shot)
    v = boot('pendrive1', ['-bios', fw], 'pendrive-1'); v.keys('nota\n'); v.keys('queda en el pendrive'); v.key('esc'); v.keys('copia\n'); time.sleep(2); v.shot('pendrive-copia'); v.keys('apagar\n'); v.p.wait(60)
    t = json.loads(subprocess.run(['sfdisk', '-J', pen], capture_output=True, text=True, check=True).stdout)['partitiontable']['partitions']; new = [p for p in t if p.get('name') == 'Datos Blackline']; assert len(new) == 1, t; data = f"{pen}@@{new[0]['start'] * 512}"
    assert mt('mtype', '-i', data, '::/notas/Nota 1.txt').stdout == b'queda en el pendrive', mt('mdir', '-/', '-i', data, '::/').stdout
    ls = mt('mdir', '-b', '-i', other, '::/').stdout.decode(); z = re.search(r'blackline-copia-[\d-]+\.zip', ls); assert z, ls; import io, zipfile; k = zipfile.ZipFile(io.BytesIO(mt('mtype', '-i', other, f'::/{z[0]}').stdout)); assert k.testzip() is None and k.read('notas/Nota 1.txt') == b'queda en el pendrive'
    assert mt('mdel', '-i', data, '::/notas/Nota 1.txt').returncode == 0
    v = boot('pendrive2', ['-bios', fw], 'pendrive-2'); v.keys('archivos\n'); v.key('tab'); v.key('tab'); v.key('ret'); time.sleep(2); v.shot('pendrive-repone'); v.keys('apagar\n'); v.p.wait(60); assert mt('mtype', '-i', data, '::/notas/Nota 1.txt').stdout == b'queda en el pendrive', 'la copia se repone'
    if arch == 'x86_64': v = boot('pendrive3', [], 'pendrive-bios'); v.q('quit'); v.p.wait()
    assert len(json.loads(subprocess.run(['sfdisk', '-J', pen], capture_output=True, text=True).stdout)['partitiontable']['partitions']) == len(t); print('pendrive: crea su espacio una sola vez, conserva los archivos, sigue arrancando; copia y reposición bien')
def clock():
    """Con el reloj de placa en una fecha vieja avisa, y al poner la hora la conserva."""
    disk = f'{out}/hora.img'; open(disk, 'wb').truncate(0); os.truncate(disk, 64 << 20); subprocess.run(['mkfs.ext4', '-qF', '-L', 'BLOSDATA', disk], check=True); d = ['-drive', f'file={disk},if=virtio,format=raw', '-rtc', 'base=2001-01-01T00:00:00']
    v = VM('hora', (1280, 800), d); v.wait('la hora no está confirmada'); v.wait('pantalla 1280x800'); time.sleep(1); v.shot('hora-aviso')
    for ch in 'hora 2027-03-04 10.30': v.keys(ch) if ch != '-' else v.key('slash')
    v.keys('\n'); time.sleep(1); v.shot('hora-puesta'); v.keys('apagar\n'); v.wait('blos: apagado'); v.end()
    got = int(subprocess.run(['debugfs', '-R', 'cat /.hora', disk], capture_output=True, text=True).stdout); assert 0 <= got - 1804156200 < 300, got; print('hora: avisa si no está confirmada y guarda la que se pone')
def pro(token):
    """Pro: licencia en un pendrive, gráfico y alarma con un instrumento emulado, e informe PDF. Usa una imagen compilada con la clave de prueba."""
    disk = f'{out}/pro.img'; stick = f'{out}/pendrive.img'
    for f, k, a in ((disk, 256, ['mkfs.ext4', '-qF', '-L', 'BLOSDATA']), (stick, 64, ['mkfs.vfat', '-F', '32', '-n', 'PEN'])): open(f, 'wb').truncate(0); os.truncate(f, k << 20); subprocess.run(a + [f], check=True, stdout=subprocess.DEVNULL)
    open(f'{out}/licencia.txt', 'w').write(token + '\n'); subprocess.run(['mcopy', '-i', stick, f'{out}/licencia.txt', '::/'], check=True); tty = f'/tmp/blos-{os.getpid()}-pro'
    v = VM('pro', (1280, 800), ['-drive', f'file={disk},if=virtio,format=raw', '-device', 'qemu-xhci', '-chardev', f'socket,id=eq,path={tty},server=on,wait=off', '-device', 'usb-serial,chardev=eq', '-drive', f'file={stick},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p']); v.wait('pantalla 1280x800'); time.sleep(2)
    v.keys('cuenta\n'); v.key('tab'); v.key('ret'); time.sleep(1.5); v.shot('pro-cuenta'); v.key('esc'); eq = socket.socket(socket.AF_UNIX); eq.connect(tty); v.keys('instrumentos\n'); v.wait('módulo instrumentos iniciado'); time.sleep(1); v.key('tab'); v.key('tab'); v.key('ret'); time.sleep(1.5)
    import math
    for i in range(60): eq.sendall(f'TEMP;{21 + 3 * math.sin(i / 6):.2f};HUM;{60 - i / 10:.1f}\r\n'.encode()); time.sleep(.04)
    time.sleep(1); v.keys('19.5 23\n'); eq.sendall(b'TEMP;25.40;HUM;54.0\r\n'); time.sleep(1.2); v.shot('pro-instrumentos'); v.key('esc'); v.key('esc'); v.keys('superficies\n'); v.wait('módulo superficies iniciado'); v.keys('cocina 3 x 2,40\n'); v.keys('estar 4,20 x 5\n'); v.key('tab'); v.key('tab'); v.key('ret'); time.sleep(1); v.shot('pro-superficies'); v.key('esc'); v.key('esc'); v.keys('apagar\n'); v.wait('blos: apagado'); v.end()
    cat = lambda f: subprocess.run(['debugfs', '-R', f'cat {f}', disk], capture_output=True).stdout
    assert cat('/licencia.txt').decode() == token; assert cat('/modulos-datos/superficies/superficies.pdf').startswith(b'%PDF-1.4'); ls = subprocess.run(['debugfs', '-R', 'ls -p /modulos-datos/instrumentos', disk], capture_output=True, text=True).stdout
    csv = cat('/modulos-datos/instrumentos/' + re.search(r'registro-[\d-]+\.csv', ls)[0]).decode(); assert csv.startswith('fecha_utc;dato;alarma') and csv.rstrip().endswith('Z;"TEMP;25.40;HUM;54.0";1'), csv[-300:]; print('Pro: licencia desde pendrive, alarma registrada e informe PDF')
def viejo():
    """PC de 32 bits con BIOS, Pentium II y 256 MB: arranca del CD y de un pendrive USB 1.1, guarda, y los módulos corren aislados."""
    disk = f'{out}/ide.img'; open(disk, 'wb').truncate(0); os.truncate(disk, 128 << 20); subprocess.run(['mkfs.ext4', '-qF', '-L', 'BLOSDATA', disk], check=True); cat = lambda f: subprocess.run(['debugfs', '-R', f'cat {f}', disk], capture_output=True).stdout
    v = usual('viejo-cd', ['-drive', f'file={disk},if=ide,format=raw', '-boot', 'd'], True, 'viejo-1'); v.keys('nota\n'); time.sleep(2); v.keys('desde un equipo viejo'); v.key('esc'); v.key('esc'); v.keys('sistema\n'); time.sleep(4); v.shot('viejo-2'); v.key('esc'); v.key('esc')
    v.keys('superficies\n'); time.sleep(4); v.keys('cocina 3 x 2,40\n'); time.sleep(2); v.shot('viejo-3'); v.key('esc'); v.keys('apagar\n'); v.end(90)
    assert cat('"/notas/Nota 1.txt"') == b'desde un equipo viejo', subprocess.run(['debugfs', '-R', 'ls -p /notas', disk], capture_output=True, text=True).stdout; ls = subprocess.run(['debugfs', '-R', 'ls -p /modulos-datos/superficies', disk], capture_output=True, text=True).stdout; assert 'locales.txt' in ls, ls
    pen = f'{out}/pendrive.img'; subprocess.run(['cp', f'{out}/blackline-os-i686.iso', pen], check=True); os.truncate(pen, 1 << 30); d = ['-usb', '-drive', f'file={pen},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p,bootindex=0']
    v = usual('viejo-usb', d, 'disco', 'viejo-4'); v.keys('nota\n'); time.sleep(2); v.keys('en el pendrive'); v.key('esc'); v.keys('apagar\n'); v.end(90)
    t = json.loads(subprocess.run(['sfdisk', '-J', pen], capture_output=True, text=True, check=True).stdout)['partitiontable']['partitions']; new = [p for p in t if p.get('name') == 'Datos Blackline']; assert len(new) == 1, t
    assert mt('mtype', '-i', f"{pen}@@{new[0]['start'] * 512}", '::/notas/Nota 1.txt').stdout == b'en el pendrive'; print('PC de 32 bits: arranca del CD y del pendrive, guarda y corre los módulos')
def raspi():
    """Raspberry Pi 3 emulada: crea la partición de datos en la tarjeta, guarda una nota y la conserva al volver a encender."""
    card = f'{out}/tarjeta.img'; subprocess.run(['cp', f'{out}/blackline-os-raspberry-pi.img', card], check=True); os.truncate(card, 2 << 30); d = ['-drive', f'file={card},if=sd,format=raw']; data = f'{card}@@{524288 * 512}'
    v = VM('raspi', (0, 0), d, append='blos.grow'); v.wait('partición de datos creada', 300); v.wait(r'pantalla \d+x\d+ · 3 módulos', 300); time.sleep(6); assert v.usual(v.shot('raspi')), 'la interfaz se ve en pantalla'; 
    for k in range(4): # el USB emulado de la placa a veces pierde una tecla: se comprueba que la nota se abrió antes de escribir en ella
        v.keys('nota\n'); time.sleep(2)
        if 'nota nueva' in v.text(): break
        print('el teclado emulado perdió una tecla: se repite'); v.key('esc')
    assert 'nota nueva' in v.text(), 'la nota se abre'; v.keys('desde la placa'); v.key('esc'); v.keys('sistema\n'); time.sleep(3); v.shot('raspi-sistema'); v.keys('apagar\n'); v.wait('blos: apagado', 120); v.end()
    got = mt('mtype', '-i', data, '::/notas/Nota 1.txt'); assert got.stdout == b'desde la placa', (got, mt('mdir', '-/', '-i', data, '::/').stdout.decode(errors='replace')); v = VM('raspi2', (0, 0), d, append='blos.grow'); v.wait(r'datos en /dev/mmcblk\dp2 \(vfat\)', 300); v.wait(r'pantalla \d+x\d+', 120); assert 'creada' not in v.text(); v.q('quit'); print('Raspberry Pi 3: arranca, crea sus datos una sola vez y los conserva')
if __name__ == '__main__' and os.environ.get('BLOS_TEST_LICENSE'): pro(os.environ['BLOS_TEST_LICENSE']); print('OK')
elif __name__ == '__main__' and arch == 'raspi': raspi(); print('OK')
elif __name__ == '__main__' and arch == 'i686': viejo(); print('OK')
elif __name__ == '__main__':
    disk = f'{out}/datos.img'; subprocess.run(['truncate', '-s', '64M', disk], check=True); subprocess.run(['rm', '-rf', f'{out}/semilla'], check=True); s = f'{out}/semilla'; os.makedirs(f'{s}/modulos/sonda'); os.makedirs(f'{s}/notas'); open(f'{s}/notas/secreto.txt', 'w').write('x')
    subprocess.run(['install', '-m755', f'{here}/target/{arch}-unknown-linux-gnu/release/sonda', f'{s}/modulos/sonda/sonda'], check=True); open(f'{s}/modulos/sonda/module.json', 'w').write('{"id":"sonda","name":{"es":"Sonda"},"summary":{"es":"Prueba"},"version":"1","exec":"sonda","plan":"free","permissions":["data"]}')
    subprocess.run(['mkfs.ext4', '-q', '-F', '-L', 'BLOSDATA', '-d', s, disk], check=True)
    d = ['-drive', f'file={disk},if=virtio,format=raw']; t0 = time.time()
    tty = f'/tmp/blos-{os.getpid()}-tty'; v = VM('apaisado', (1280, 800), d + ['-device', 'qemu-xhci', '-chardev', f'socket,id=eq,path={tty},server=on,wait=off', '-device', 'usb-serial,chardev=eq'], nic=True); v.wait(r'pantalla 1280x800 · 4 módulos'); print(f'arranque hasta la interfaz: {time.time() - t0:.1f} s')
    assert re.search(r'interfaces de red: .*(eth|en)', v.text()), 'la máquina de prueba debe tener placa de red'
    v.shot('portada'); v.key('ret'); v.shot('inicio'); v.keys('nota\n'); v.keys('obra de la calle lima\nrevisar replanteo'); v.shot('nota'); v.key('esc'); v.key('esc')
    v.keys('unidades\n'); v.wait('módulo unidades iniciado'); v.keys('3.048\n'); v.shot('modulo'); v.key('esc'); v.key('esc'); v.keys('superficies\n'); v.wait('módulo superficies iniciado'); [v.keys(f'{x} 3 x 2,40\n') for x in ('uno', 'dos', 'tres', 'cuatro')]; v.shot('superficies-prueba'); v.key('esc'); v.key('esc'); v.keys('cuenta\n'); v.shot('cuenta'); v.keys('contraste\n'); v.shot('contraste'); v.keys('contraste\n'); v.keys('sistema\n'); v.shot('sistema'); v.keys('apariencia\n'); v.shot('apariencia'); v.keys('portada\n'); v.shot('portada-2')
    v.keys('sonda\n'); v.wait('módulo sonda iniciado'); v.shot('aislamiento'); v.key('esc'); v.key('esc')
    eq = socket.socket(socket.AF_UNIX); eq.connect(tty); v.keys('instrumentos\n'); v.wait('módulo instrumentos iniciado'); time.sleep(1); v.key('tab'); v.key('tab'); v.key('ret'); time.sleep(1.5)
    for i in range(5): eq.sendall(f'TEMP;{20 + i}.5;HUM;{60 - i}\r\n'.encode()); time.sleep(.3)
    time.sleep(1); v.shot('instrumentos'); v.key('esc')
    v.keys('apagar\n'); v.wait('blos: apagado'); v.end()
    ls = subprocess.run(['debugfs', '-R', 'ls -p /modulos-datos/instrumentos', disk], capture_output=True, text=True).stdout; reg = re.search(r'registro-[\d-]+\.csv', ls); assert reg, ls
    csv = subprocess.run(['debugfs', '-R', f'cat /modulos-datos/instrumentos/{reg[0]}', disk], capture_output=True, text=True).stdout; assert csv.count('TEMP;') == 5 and 'Z;"TEMP;24.5;HUM;56"' in csv, csv; ficha = subprocess.run(['debugfs', '-R', f'cat /modulos-datos/instrumentos/{reg[0][:-4]}-ficha.txt', disk], capture_output=True, text=True).stdout; assert 'Datos guardados: ' in ficha and 'Blackline OS: ' in ficha, ficha; print('módulo C++: 5 lecturas del instrumento USB guardadas')
    got = subprocess.run(['debugfs', '-R', 'cat "/notas/Nota 1.txt"', disk], capture_output=True, text=True).stdout
    assert got == 'obra de la calle lima\nrevisar replanteo', repr(got); assert 'Kernel panic' not in v.text() and 'inesperada' not in v.text(); r = subprocess.run(['debugfs', '-R', 'cat /modulos-datos/sonda/resultado.txt', disk], capture_output=True, text=True).stdout; print(r); assert r.count('BLOQUEADO') == 7 and 'PERMITIDO' not in r and 'propia: escribe' in r, r
    print('la nota quedó guardada en el disco y el equipo se apagó bien')
    v = VM('vertical', (720, 1440), touch=True, append='blos.nodata'); v.wait(r'pantalla 720x1440'); v.shot('telefono-portada'); v.tap(.5, .5); v.shot('telefono'); v.tap(.75, .955); v.shot('telefono-sistema'); v.keys('apagar\n'); v.wait('blos: apagado'); v.end(); print('pantalla vertical: bien'); clock()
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
            v.q('quit'); print('ISO (UEFI): arranca hasta la interfaz'); stick(fw); install(fw)
    print('OK')
