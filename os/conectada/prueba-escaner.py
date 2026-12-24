"""Un escáner de red de mentira (eSCL, el protocolo de los multifunción actuales) para probar el camino completo sin un equipo físico."""
import http.server, io, subprocess, sys
from PIL import Image
P = 8640; b = io.BytesIO(); Image.linear_gradient('L').resize((850, 1100)).convert('RGB').save(b, 'JPEG', dpi=(100, 100)); FOTO = b.getvalue(); quedan = 0
NS = 'xmlns:pwg="http://www.pwg.org/schemas/2010/12/sm" xmlns:scan="http://schemas.hp.com/imaging/escl/2011/05/03"'
RES = ''.join(f'<scan:DiscreteResolution><scan:XResolution>{r}</scan:XResolution><scan:YResolution>{r}</scan:YResolution></scan:DiscreteResolution>' for r in (75, 100, 150, 300, 600))
CAP = f'<?xml version="1.0"?><scan:ScannerCapabilities {NS}><pwg:Version>2.6</pwg:Version><pwg:MakeAndModel>Escaner de prueba</pwg:MakeAndModel><scan:UUID>0f4e2c10-0000-1000-8000-0123456789ab</scan:UUID><scan:Platen><scan:PlatenInputCaps><scan:MinWidth>16</scan:MinWidth><scan:MaxWidth>2550</scan:MaxWidth><scan:MinHeight>16</scan:MinHeight><scan:MaxHeight>3300</scan:MaxHeight><scan:MaxScanRegions>1</scan:MaxScanRegions><scan:SettingProfiles><scan:SettingProfile><scan:ColorModes><scan:ColorMode>Grayscale8</scan:ColorMode><scan:ColorMode>RGB24</scan:ColorMode></scan:ColorModes><scan:DocumentFormats><pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat><scan:DocumentFormatExt>image/jpeg</scan:DocumentFormatExt></scan:DocumentFormats><scan:SupportedResolutions><scan:DiscreteResolutions>{RES}</scan:DiscreteResolutions></scan:SupportedResolutions></scan:SettingProfile></scan:SettingProfiles></scan:PlatenInputCaps></scan:Platen></scan:ScannerCapabilities>'
EST = f'<?xml version="1.0"?><scan:ScannerStatus {NS}><pwg:Version>2.6</pwg:Version><pwg:State>Idle</pwg:State></scan:ScannerStatus>'
class E(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def di(self, n, b=b'', t='text/xml', **k):
        self.send_response(n); [self.send_header(a.replace('_', '-'), v) for a, v in k.items()]; self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        global quedan
        if self.path.endswith('ScannerCapabilities'): return self.di(200, CAP.encode())
        if self.path.endswith('ScannerStatus'): return self.di(200, EST.encode())
        if self.path.endswith('NextDocument') and quedan: quedan -= 1; return self.di(200, FOTO, 'image/jpeg')
        self.di(404)
    def do_POST(self): global quedan; self.rfile.read(int(self.headers.get('Content-Length') or 0)); quedan = 1; self.di(201, Location=f'http://{self.headers["Host"]}/eSCL/ScanJobs/1')
    def do_DELETE(self): self.di(200)
p = subprocess.Popen(['avahi-publish', '-s', 'Escaner de prueba', '_uscan._tcp', str(P), 'txtvers=1', 'vers=2.6', 'rs=eSCL', 'ty=Escaner de prueba', 'pdl=image/jpeg', 'cs=color,grayscale', 'is=platen', 'duplex=F'])
http.server.ThreadingHTTPServer(('0.0.0.0', P), E).serve_forever()
