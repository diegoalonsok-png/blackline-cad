#!/usr/bin/env python3
"""Arranca la edición conectada en QEMU desde un pendrive emulado y comprueba red, Wi-Fi simulado, sonido, escritorio y que los datos sigan al volver a encender."""
import atexit, json, os, re, shutil, socket, subprocess, sys, time
os.chdir(os.path.dirname(os.path.abspath(__file__))); O = '../out/conectada'; S = os.path.abspath('../out/capturas'); os.makedirs(S, exist_ok=True); pen = f'{O}/pendrive.img'
def muestra(p):
    """La captura, en chico, dentro del registro."""
    import base64, io; from PIL import Image
    b = io.BytesIO(); Image.open(p).convert('RGB').resize((800, 500)).save(b, 'WEBP', quality=60); print(f'CAPTURA {os.path.basename(p)} {base64.b64encode(b.getvalue()).decode()}')
class VM:
    def __init__(self, n):
        self.ser, self.qmp = f'/tmp/bl-{os.getpid()}-{n}.ser', f'/tmp/bl-{os.getpid()}-{n}.qmp'
        kvm = ['-enable-kvm', '-cpu', 'host'] if os.access('/dev/kvm', os.W_OK) else ['-cpu', 'max']
        self.p = subprocess.Popen(['qemu-system-x86_64', '-M', 'q35', *kvm, '-m', '3072', '-smp', '4', '-display', 'none', '-vga', 'none', '-device', 'virtio-vga,xres=1280,yres=800', '-kernel', f'{O}/iso/live/vmlinuz', '-initrd', f'{O}/iso/live/initrd', '-append', 'boot=live console=tty0 quiet loglevel=3 systemd.show_status=false systemd.debug_shell=ttyS0',
            '-device', 'qemu-xhci', '-drive', f'file={pen},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p,removable=on', '-nic', 'user,model=e1000e', '-device', 'ich9-intel-hda', '-audiodev', 'none,id=a', '-device', 'hda-duplex,audiodev=a', '-device', 'virtio-keyboard-pci', '-device', 'virtio-tablet-pci', '-serial', f'unix:{self.ser},server=on,wait=off', '-qmp', f'unix:{self.qmp},server=on,wait=off'])
        atexit.register(self.p.kill); self.s, self.q = self.une(self.ser), self.une(self.qmp); self.f = self.q.makefile('rw'); self.f.readline(); self.pide('qmp_capabilities'); self.s.setblocking(False); self.log = ''
    def une(self, r):
        for _ in range(100):
            try: s = socket.socket(socket.AF_UNIX); s.connect(r); return s
            except OSError: time.sleep(.1)
        raise SystemExit('FALLA: QEMU no arrancó')
    def pide(self, c, **a):
        self.f.write(json.dumps({'execute': c, 'arguments': a}) + '\n'); self.f.flush()
        while True:
            r = json.loads(self.f.readline())
            if 'return' in r or 'error' in r: return r
    def lee(self):
        try: self.log += self.s.recv(65536).decode(errors='replace')
        except BlockingIOError: time.sleep(.1)
    def espera(self, pat, t=240, desde=0):
        fin = time.time() + t
        while time.time() < fin:
            self.lee(); m = re.search(pat, self.log[desde:], re.S)
            if m: return m
        raise SystemExit(f'FALLA: no apareció «{pat}»\n{self.log[-3500:]}')
    def sh(self, c, t=60):
        n = len(self.log); k = f'FIN{time.time_ns()}'; self.s.setblocking(True); self.s.sendall(f'{c}; echo "{k[:3]}""{k[3:]}" $?\n'.encode()); self.s.setblocking(False)
        m = self.espera(k + r' (\d+)', t, n); return re.sub(r'\x1b\[[?0-9;]*[a-zA-Z]', '', self.log[n:n + m.start()]).strip(), int(m[1])
    def hasta(self, c, pat, t=120):
        fin = time.time() + t; o = ''
        while time.time() < fin:
            o = self.sh(c)[0]
            if re.search(pat, o): return o
            time.sleep(2)
        print(self.sh('systemctl --failed --no-pager; journalctl -b -u blackline-sesion -u blackline-equipo -u blackline-datos --no-pager | tail -60; ps -eo user,pid,args --no-headers | grep -v "\\[" | cut -c1-160')[0]); muestra(self.foto('falla')); raise SystemExit(f'FALLA: «{c}» no dio «{pat}»:\n{o}')
    def foto(self, n): p = f'{S}/conectada-{n}.png'; self.pide('screendump', filename=p, format='png'); time.sleep(1); return p
    def tecla(self, *k): self.pide('send-key', keys=[{'type': 'qcode', 'data': x} for x in k]); time.sleep(.3)
    def fin(self): self.sh('sync'); self.s.sendall(b'systemctl poweroff\n'); self.p.wait(90)
API = "curl -s -H 'X-Blackline: equipo' http://127.0.0.1:8181/_equipo/"
shutil.copy(f'{O}/blackline-os-conectada-x86_64.iso', pen); os.truncate(pen, os.path.getsize(pen) + (2 << 30)); t0 = time.time()
v = VM('uno'); v.espera(r'[#$] $'); print(f'arranque: {time.time() - t0:.0f} s'); v.sh('stty -echo cols 400; export TERM=dumb SYSTEMD_PAGER=cat')
print('datos:', v.hasta('cat /run/blackline-datos', r'/dev/sd[a-z]\d'))
e = json.loads(re.search(r'\{.*\}', v.hasta(API + 'estado', r'"cable"'))[0]); print('red por cable:', e['redes'])
print('internet:', v.sh('curl -sI -m 20 https://blackline-cad.org/ | head -1')[0]); v.hasta('pgrep -c -f "[c]hromium.*8181"', r'^[1-9]')
from PIL import Image
def viva(n):
    for _ in range(60):
        i = Image.open(v.foto(n)).convert('RGB').resize((160, 100))
        if len(i.getcolors(16000) or range(16000)) > 700: return
        time.sleep(2)
    print(v.sh('journalctl -b -u blackline-sesion --no-pager | tail -60; ps -eo user,pid,args --no-headers | grep -v "\\[" | cut -c1-160')[0]); muestra(v.foto(n)); raise SystemExit('FALLA: el escritorio no se ve')
viva('portada'); time.sleep(3); v.tecla('ret'); time.sleep(2); muestra(v.foto('escritorio')); print('escritorio a la vista')
print('sonido:', v.hasta(API + 'estado', r'"volumen": \{')[-160:])
v.sh('modprobe mac80211_hwsim radios=2'); time.sleep(4)
print(v.sh('nmcli con add type wifi ifname wlan0 con-name AP ssid "Campo Norte" wifi.mode ap wifi-sec.key-mgmt wpa-psk wifi-sec.psk cosecha2026 ipv4.method shared connection.autoconnect no >/dev/null && nmcli -w 30 con up AP')[0]); v.hasta('nmcli dev wifi rescan ifname wlan1; nmcli -t -f SSID dev wifi list ifname wlan1', 'Campo Norte')
malo = v.sh("printf 'claveEquivocada\\n' | nmcli -w 40 --ask device wifi connect 'Campo Norte' ifname wlan1", 70); print('clave mala:', malo); assert malo[1] != 0
v.sh("nmcli con delete 'Campo Norte'"); bien = v.sh("printf 'cosecha2026\\n' | nmcli -w 40 --ask device wifi connect 'Campo Norte' ifname wlan1", 70); print('clave buena:', bien); assert bien[1] == 0
print(v.hasta(API + 'estado', 'Campo Norte')[-400:]); v.sh('true'); v.pide('input-send-event', events=[{'type': 'abs', 'data': {'axis': 'x', 'value': int(35 / 1280 * 32767)}}, {'type': 'abs', 'data': {'axis': 'y', 'value': int(768 / 800 * 32767)}}]); time.sleep(.3)
for d in (True, False): v.pide('input-send-event', events=[{'type': 'btn', 'data': {'down': d, 'button': 'left'}}]); time.sleep(.2)
time.sleep(5); muestra(v.foto('conectada')); assert 'Campo Norte' in v.sh('ls /datos/red')[0]
print('fallas de servicios:', v.sh('systemctl --failed --no-legend --no-pager')[0] or 'ninguna'); v.sh('echo prueba > /datos/marca'); v.fin()
v = VM('dos'); v.espera(r'[#$] $'); v.sh('stty -echo cols 400; export TERM=dumb'); v.hasta('cat /run/blackline-datos', r'/dev/sd[a-z]\d'); assert v.sh('cat /datos/marca')[0] == 'prueba'; assert 'Campo Norte' in v.sh('nmcli -t -f NAME con')[0]; print('segundo encendido: conserva los datos y la red guardada'); v.fin(); print('OK')
