#!/usr/bin/env python3
"""Arranca la edición conectada en QEMU desde un pendrive emulado, con Arranque Seguro y en modo BIOS. Comprueba red, Wi-Fi simulado, sonido, escritorio y que los datos sigan.
Después la instala en un disco que ya tenía otro sistema y la arranca desde ahí, sin pendrive, en los dos modos."""
import atexit, base64, json, os, re, shutil, socket, subprocess, sys, time
os.chdir(os.path.dirname(os.path.abspath(__file__))); O = '../out/conectada'; S = os.path.abspath('../out/capturas'); os.makedirs(S, exist_ok=True); pen, disco = f'{O}/pendrive.img', f'{O}/disco.img'
def muestra(p):
    """La captura, en chico, dentro del registro."""
    import base64, io; from PIL import Image
    b = io.BytesIO(); Image.open(p).convert('RGB').resize((800, 500)).save(b, 'WEBP', quality=60); print(f'CAPTURA {os.path.basename(p)} {base64.b64encode(b.getvalue()).decode()}')
class VM:
    def __init__(self, n, pendrive=True, disco_=False, uefi=False, memoria=3072):
        self.ser, self.qmp = f'/tmp/bl-{os.getpid()}-{n}.ser', f'/tmp/bl-{os.getpid()}-{n}.qmp'
        kvm = ['-enable-kvm', '-cpu', 'host'] if os.access('/dev/kvm', os.W_OK) else ['-cpu', 'max']; b64 = lambda t: base64.b64encode(t.encode()).decode()
        # La consola de la prueba entra como credencial de la máquina virtual: la imagen que se prueba es la misma que se publica.
        cred = lambda k, t: ['-smbios', f'type=11,value=io.systemd.credential.binary:{k}={b64(t)}']
        cons = cred('systemd.extra-unit.prueba.service', '[Unit]\nDefaultDependencies=no\nIgnoreOnIsolate=yes\n[Service]\nExecStart=/bin/sh -i\nRestart=always\nRestartSec=0\nStandardInput=tty\nTTYPath=/dev/ttyS0\nTTYReset=yes\nKillMode=process\n') + cred('systemd.unit-dropin.multi-user.target', '[Unit]\nWants=prueba.service\n')
        firme = []
        if uefi: shutil.copy('/usr/share/OVMF/OVMF_VARS_4M.ms.fd', f'{O}/vars-{n}.fd'); firme = ['-global', 'driver=cfi.pflash01,property=secure,value=on', '-drive', 'if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.ms.fd', '-drive', f'if=pflash,format=raw,file={O}/vars-{n}.fd']
        disp = (['-drive', f'file={pen},if=none,id=p,format=raw', '-device', 'usb-storage,drive=p,removable=on,bootindex=0'] if pendrive else []) + (['-drive', f'file={disco},if=none,id=d,format=raw', '-device', 'ide-hd,drive=d,bus=ide.0,model=DISCO-PRUEBA,bootindex=1'] if disco_ else [])
        self.p = subprocess.Popen(['qemu-system-x86_64', '-M', 'q35,smm=on', *kvm, *firme, '-m', str(memoria), '-smp', '4', '-display', 'none', '-vga', 'none', '-device', 'virtio-vga,xres=1280,yres=800', *cons,
            '-device', 'qemu-xhci', *disp, '-nic', 'user,model=e1000e', '-device', 'ich9-intel-hda', '-audiodev', 'none,id=a', '-device', 'hda-duplex,audiodev=a', '-device', 'virtio-keyboard-pci', '-device', 'virtio-tablet-pci', '-serial', f'unix:{self.ser},server=on,wait=off', '-qmp', f'unix:{self.qmp},server=on,wait=off'])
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
        muestra(self.foto('falla')); raise SystemExit(f'FALLA: no apareció «{pat}»\n{self.log[-3500:]}')
    def sh(self, c, t=60):
        n = len(self.log); k = f'FIN{time.time_ns()}'; self.s.setblocking(True); self.s.sendall(f'{c}{"" if c.rstrip().endswith("&") else ";"} echo "{k[:3]}""{k[3:]}" $?\n'.encode()); self.s.setblocking(False)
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
shutil.copy(f'{O}/blackline-os-conectada-x86_64.iso', pen); os.truncate(pen, os.path.getsize(pen) + (2 << 30)); 
subprocess.run(f'rm -f {disco}; truncate -s 16G {disco}; echo "label: gpt\n,,0FC63DAF-8483-4772-8E79-3D69D8477DE4" | sfdisk -q {disco}; mkfs.ext4 -qF -L VIEJO -E offset=1048576 {disco} 15G', shell=True, check=True)
def enciende(n, **k): t = time.time(); v = VM(n, **k); v.espera(r'[#$] $'); v.sh('stty -echo cols 400; export TERM=dumb SYSTEMD_PAGER=cat'); print(f'arranque {n}: {time.time() - t:.0f} s'); return v
v = enciende('pendrive-uefi', disco_=True, uefi=True, memoria=5120); print('arranque seguro:', v.sh('od -An -tu1 -j4 /sys/firmware/efi/efivars/SecureBoot-*')[0]); assert v.sh('od -An -tu1 -j4 /sys/firmware/efi/efivars/SecureBoot-*')[0].strip() == '1'
print('datos:', v.hasta('cat /run/blackline-datos', r'/dev/sd[a-z]\d'))
e = json.loads(re.search(r'\{.*\}', v.hasta(API + 'estado', r'"cable"'))[0]); print('red por cable:', e['redes'])
print('internet:', v.hasta('curl -sI -m 20 https://blackline-cad.org/ | head -1', 'HTTP/')); v.hasta('pgrep -c -f "[c]hromium.*8181"', r'^[1-9]')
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
# Bluetooth: dos placas virtuales. La segunda hace de auricular visible y el panel tiene que encontrarla.
print('bluetooth:', v.sh('(apt-get update && apt-get install -y --no-install-recommends bluez-test-tools) >/tmp/apt 2>&1; tail -1 /tmp/apt; modprobe hci_vhci; which btvirt', 200)[0]); v.sh('btvirt -l2 >/dev/null 2>&1 & sleep 3'); print(v.sh('bluetoothctl list')[0]); v.sh("curl -s -H 'X-Blackline: equipo' -H 'Content-Type: application/json' -d '{\"hacer\": \"bt\", \"valor\": true}' http://127.0.0.1:8181/_equipo/orden")
if v.sh('which btvirt')[1] == 0: print('panel bluetooth:', v.hasta(API + 'estado', r'"bluetooth": \{')[-420:])
else: print('AVISO: btvirt no está; Bluetooth queda sin probar con placa virtual')
print('zona:', v.sh('timedatectl show -p Timezone; cat /datos/zona; true')[0])
# Reparación: se mata el servidor de red y el cuidador lo levanta.
v.hasta('systemctl is-active blackline-cuidado', '^active'); v.sh('systemctl kill -s KILL NetworkManager; systemctl stop NetworkManager'); print('reparación:', v.hasta('systemctl is-active NetworkManager', '^active', 90)); v.hasta('cat /run/blackline-cuidado', 'sin', 300); print('controladores:', v.sh('cat /run/blackline-cuidado; journalctl -b -u blackline-cuidado -o cat --no-pager | tail -12')[0])
v.sh('nmcli -w 30 con up AP; sleep 3'); print('fallas de servicios:', v.sh('systemctl --failed --no-legend --no-pager')[0] or 'ninguna'); v.sh('echo prueba > /datos/marca')
manda = lambda d, t=60: json.loads(re.search(r'\{.*\}', v.sh(f"curl -s -m {t} -H 'X-Blackline: equipo' -H 'Content-Type: application/json' -d '{json.dumps(d)}' http://127.0.0.1:8181/_equipo/orden", t + 20)[0])[0])
ve = lambda q, t=60: json.loads(re.search(r'\{.*\}', v.sh(f"curl -s -m {t} -H 'X-Blackline: equipo' 'http://127.0.0.1:8181/_equipo/{q}'", t + 20)[0])[0])
def sube(origen, destino):
    v.sh(f': > {destino}.b'); b = base64.b64encode(open(origen, 'rb').read()).decode()
    for i in range(0, len(b), 900): v.sh(f"printf %s '{b[i:i + 900]}' >> {destino}.b")
    v.sh(f'base64 -d {destino}.b > {destino}')
# Pendrive que se enchufa con el equipo prendido: se abre solo, se copia y se saca.
subprocess.run(f'truncate -s 64M {O}/otro.img; mkfs.vfat -n OBRA {O}/otro.img >/dev/null; echo eje 4 > /tmp/eje.txt; mcopy -i {O}/otro.img /tmp/eje.txt ::/eje.txt', shell=True, check=True); v.pide('blockdev-add', driver='raw', **{'node-name': 'otro', 'file': {'driver': 'file', 'filename': os.path.abspath(f'{O}/otro.img')}}); print('enchufar:', v.pide('device_add', driver='usb-storage', drive='otro', id='otro', removable=True))
v.hasta('ls /media/blackline/OBRA', 'eje.txt'); m = [d for d in ve('medios')['discos'] if any(p['nombre'] == 'OBRA' for p in d['partes'])][0]; print('pendrive:', m); assert m['clase'] == 'usb' and m['partes'][0]['escribe']
r = manda({'hacer': 'copiar', 'de': ['/media/blackline/OBRA/eje.txt'], 'a': '/home/blackline/Downloads'}); assert r['bien'], r; v.sh('echo vuelta > /home/blackline/Downloads/vuelta.txt'); r = manda({'hacer': 'copiar', 'de': ['/home/blackline/Downloads/vuelta.txt'], 'a': '/media/blackline/OBRA'}); assert r['bien'], r; print('uso:', ve('uso?ruta=/media/blackline/OBRA')['clases'])
r = manda({'hacer': 'disco-sacar', 'valor': m['id']}); assert r['bien'], r; v.pide('device_del', id='otro'); assert 'vuelta.txt' in subprocess.run(['mdir', '-b', '-i', f'{O}/otro.img', '::/'], capture_output=True, text=True).stdout; print('pendrive: se abre solo, copia en los dos sentidos y se saca con todo escrito')
# Impresora de red de mentira: buscarla, agregarla e imprimir la hoja de prueba.
v.sh('mkdir -p /run/imp; ippeveprinter -d /run/imp -k -f application/pdf,image/urf,image/pwg-raster -M Prueba -m Laser -p 8631 "Laser de prueba" >/run/imp.log 2>&1 &'); time.sleep(4); h = [x for x in ve('buscar-impresoras')['halladas'] if x['nombre'] == 'Laser de prueba']; print('impresora:', h or v.sh('cat /run/imp.log; avahi-browse -rpt _ipp._tcp; systemctl status cups avahi-daemon --no-pager | head -30')[0]); r = manda({'hacer': 'imp-agregar', 'valor': h[0]['id']}, 90); assert r['bien'], v.sh('journalctl -u cups --no-pager | tail -30')[0]
c = ve('impresoras')['colas']; print(c); r = manda({'hacer': 'imp-prueba', 'valor': c[0]['id']}); assert r['bien'], r; print('hoja impresa:', v.hasta('ls -s /run/imp | grep -v total', r'prueba'))
sube('prueba-escaner.py', '/run/esc.py'); v.sh("sed -i 's/^from PIL import Image/Image = None/; s/^P = .*/P = 8640; import base64; FOTO = open(\"\\/run\\/foto.jpg\", \"rb\").read(); quedan = 0/' /run/esc.py"); from PIL import Image as Im; Im.linear_gradient('L').resize((425, 550)).convert('RGB').save('/tmp/foto.jpg', 'JPEG', quality=30); sube('/tmp/foto.jpg', '/run/foto.jpg'); v.sh('python3 /run/esc.py >/run/esc.log 2>&1 &'); time.sleep(4); e = ve('escaneres', 80)['escaneres']; print('escáner:', e or v.sh('cat /run/esc.log')[0]); r = manda({'hacer': 'escanear', 'escaner': e[0]['id'], 'formato': 'pdf', 'puntos': 150}, 120); assert r['bien'], r; print('escaneado:', v.sh('ls -l /home/blackline/Downloads')[0])
# Auditoría de sí mismo, incluida la comprobación del sistema completo contra su suma.
r = manda({'hacer': 'auditar'}, 600); au = ve('auditoria')['ultima']; [print('  ', p['estado'], p['es'], '|', p['des']) for p in au['pruebas']]; k = {p['id']: p['estado'] for p in au['pruebas']}; assert k['original'] == 'bien' and k['servicios'] == 'bien' and k['guarda'] == 'bien', k
print('puertas:', k.get('puertas'), '· vistazo:', json.dumps(ve('vistazo'), ensure_ascii=False)[:500]); print('equipo:', json.dumps(ve('equipo'), ensure_ascii=False)[:700]); r = manda({'hacer': 'informe'}); assert r['bien'], r; r = manda({'hacer': 'limpiar', 'que': ['navegador', 'paquetes']}); assert r['bien'], r; print('limpieza:', r['dato'])
# El menú del cubo y la paleta, a la vista.
def clic(x, y):
    v.pide('input-send-event', events=[{'type': 'abs', 'data': {'axis': 'x', 'value': int(x / 1280 * 32767)}}, {'type': 'abs', 'data': {'axis': 'y', 'value': int(y / 800 * 32767)}}]); time.sleep(.3)
    for d in (True, False): v.pide('input-send-event', events=[{'type': 'btn', 'data': {'down': d, 'button': 'left'}}]); time.sleep(.2)
v.tecla('esc'); time.sleep(1); clic(163, 766); time.sleep(4); muestra(v.foto('paleta')); v.tecla('esc'); time.sleep(1); clic(24, 18); time.sleep(2); muestra(v.foto('cubo')); v.tecla('esc'); v.tecla('esc')
pr = ve('programas'); print('programas:', [(x['nombre'], x['cpu'], x['n']) for x in pr['programas'][:6]], 'virtual:', pr['virtual']); assert pr['virtual']['total'] > 0 and any(x['nombre'].startswith('chrom') for x in pr['programas']); v.sh('(sleep 500 &) >/dev/null 2>&1'); assert manda({'hacer': 'prog-pausar', 'valor': 'sleep'})['bien']; assert manda({'hacer': 'prog-cerrar', 'valor': 'sleep'})['bien']; assert not manda({'hacer': 'prog-cerrar', 'valor': 'labwc'})['bien']; assert v.sh('pgrep -x sleep')[1] != 0
r = manda({'hacer': 'captura', 'valor': True}); assert r['bien'] and 'png' in v.sh('ls /home/blackline/Downloads')[0], r; print('captura:', r['dato'])
# Terminal, y código del escritorio con vuelta automática si no llega a dibujarse.
r = manda({'hacer': 'terminal', 'valor': True}); assert r['bien'], r; v.hasta('pgrep -a foot', 'foot'); time.sleep(3); muestra(v.foto('terminal')); v.sh('pkill foot')
# La IA del sistema: enciende sola, contesta en español sin red y se puede apagar. Los juegos y Mind se sirven desde la imagen.
def piensa(q, t=600):
    a = time.time(); o = v.sh("curl -sN -m 580 -H 'X-Blackline: equipo' -H 'Content-Type: application/json' -d '" + json.dumps({'messages': [{'role': 'system', 'content': 'Contestá en español, en una o dos frases.'}, {'role': 'user', 'content': q}], 'max_tokens': 90, 'temperature': 0}) + "' http://127.0.0.1:8181/_mente/chat | grep -o '\"content\":\"[^\"]*' | cut -d'\"' -f4 | tr -d '\\n'", t)[0]
    return o, time.time() - a
m = json.loads(re.search(r'\{.*\}', v.hasta("curl -s -H 'X-Blackline: equipo' http://127.0.0.1:8181/_mente/estado", 'ok'))[0]); print('mente:', m); assert m['ok'] and not m['viva'], m
v.sh('nmcli networking off'); o, s = piensa('Que es un muro portante?'); print(f'mente, primera respuesta sin red ({s:.0f} s):', o); assert re.search(r'carga|peso|sost|soport|estruct', o, re.I), o + v.sh('systemctl status blackline-mente --no-pager; ls -l /usr/lib/blackline-mente /run/live/medium/live')[0]
o, s = piensa('Para que sirve un patio en una casa?'); print(f'mente, encendida ({s:.0f} s):', o); assert len(o) > 20; print('memoria de la mente:', v.sh('systemctl show -p MemoryCurrent blackline-mente; free -m | head -2; ls /usr/lib/blackline-mente | wc -l')[0]); v.sh('nmcli networking on')
for c in ('mind/', 'games/', 'games/chess', 'games/solitaire', 'games/cube', 'games/towers', 'games/chess-sets.mjs', 'mind/local.mjs'): assert v.sh(f'curl -s -o /dev/null -w "%{{http_code}}" http://127.0.0.1:8181/{c}')[0].endswith('200'), c
v.sh("echo '" + base64.b64encode(json.dumps({'hacer': 'programa', 'valor': 'http://127.0.0.1:8181/games/chess?lang=es'}).encode()).decode() + "' | base64 -d > /run/p.json; curl -s -H 'X-Blackline: equipo' -H 'Content-Type: application/json' -d @/run/p.json http://127.0.0.1:8181/_equipo/orden"); time.sleep(25); muestra(v.foto('ajedrez')); v.sh("pkill -f 'app=http://127.0.0.1:8181/games'")
r = manda({'hacer': 'mente-apagar'}); assert r['bien']; assert v.sh('systemctl is-active blackline-mente')[0].strip() != 'active'; print('mente apagada')
# Juegos: la lista responde, nadie ajeno a la lista se instala y flatpak corre como la persona.
j = ve('juegos'); assert j['puestos'] == [] and j['trabajo'] == '' and j['libre'] > 0, j; assert not manda({'hacer': 'juego-instalar', 'valor': 'otro'})['bien'] and not manda({'hacer': 'juego-abrir', 'valor': 'portal-2'})['bien']; assert v.sh('flatpak --version')[1] == 0
r = manda({'hacer': 'codigo-editar'}); assert r['bien'], r; v.sh('pkill foot'); assert v.sh('test -f /datos/codigo/escritorio/index.html')[1] == 0; assert manda({'hacer': 'codigo-guardar', 'valor': 'nada'})['bien']; v.sh("sed -i 's/instantiate/noexiste/g' /datos/codigo/escritorio/app.js; pkill chromium"); print('código roto: esperando que vuelva el original'); v.hasta('ls /datos/codigo', r'escritorio \d', 150); v.hasta('pgrep -c -f "[c]hromium.*8181"', r'^[1-9]'); viva('recuperado'); print('el escritorio original volvió solo:', ve('codigo')['aviso'])
print('controlador Broadcom:', v.sh('modinfo -F version wl')[0]); assert v.sh('modinfo -F alias wl')[1] == 0
manda = lambda d: v.sh(f"curl -s -H 'X-Blackline: equipo' -H 'Content-Type: application/json' -d '{json.dumps(d)}' http://127.0.0.1:8181/_equipo/orden")[0]
ds = json.loads(re.search(r'\{.*\}', v.hasta(API + 'discos', 'DISCO-PRUEBA'))[0])['discos']; print('discos:', ds); assert len(ds) == 1 and ds[0]['tiene'] == 'Linux'; d = ds[0]['id']
print('sin la palabra:', manda({'hacer': 'instalar', 'valor': d})); time.sleep(1); assert v.sh(f'blkid -s LABEL -o value {d}1')[0] == 'VIEJO'
print('instalar:', manda({'hacer': 'instalar', 'valor': d, 'palabra': 'ERASE'})); o = v.hasta('cat /run/blackline-instalar', r'"(listo|falla)"', 400); print(o); assert '"listo"' in o; print(v.sh(f'lsblk -no NAME,SIZE,LABEL {d}')[0]); v.fin()
def sigue(v, donde):
    v.hasta('cat /home/blackline/Downloads/vuelta.txt', '^vuelta', 90); assert v.hasta('lpstat -e', 'Laser'); v.hasta('cat /run/blackline-datos', r'/dev/sd[a-z]\d'); assert v.sh('cat /datos/marca')[0] == 'prueba'; assert 'Campo Norte' in v.sh('nmcli -t -f NAME con')[0]; v.hasta(API + 'estado', '"cable"'); print(donde, 'conserva los datos y la red guardada')
v = enciende('pendrive-bios', memoria=2048); sigue(v, 'pendrive en modo BIOS:'); v.fin()
v = enciende('disco-bios', pendrive=False, disco_=True); sigue(v, 'instalado, modo BIOS:'); viva('instalado'); muestra(v.foto('instalado')); assert 'DISCO' not in v.sh(API + 'discos')[0]; v.fin()
v = enciende('disco-uefi', pendrive=False, disco_=True, uefi=True); sigue(v, 'instalado, Arranque Seguro:'); v.fin(); print('OK')
