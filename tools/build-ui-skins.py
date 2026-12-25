# Generates cad-skins.css. Each skin's rules are scoped to .app[data-bl-skin=…] in dark mode only;
# with no data-bl-skin attribute (the default) nothing here applies.
import sys
out = sys.argv[1]
def P(s):  # high-specificity prefix: beats the existing !important rules without touching them
    return f'html body .app[data-bl-skin="{s}"]:not(.bl-light):not(#blSkinA):not(#blSkinB)'

common_labeled = '''
{p} nav.bl-icon-rail{{display:grid!important;grid-template-columns:repeat(4,52px)!important;grid-auto-rows:min-content!important;width:auto!important;gap:4px!important;padding:8px!important;max-height:calc(100% - 78px)!important;overflow-y:auto!important;align-content:start!important}}
{p} nav.bl-icon-rail::before{{content:"2D DRAW · MODIFY";grid-column:1/-1;font:700 10.5px/1.2 system-ui,sans-serif;letter-spacing:.08em;padding:2px 2px 4px;color:var(--sk-head,#cfd8e0)}}
{p} nav.bl-icon-rail > button{{width:52px!important;height:50px!important;min-height:50px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:3px!important;padding:3px 2px!important}}
{p} nav.bl-icon-rail > button::after{{content:attr(aria-label);display:block;max-width:50px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 9.5px/1.1 system-ui,sans-serif;color:inherit;opacity:.9}}
{p} nav.bl-icon-rail > button svg{{width:20px!important;height:20px!important}}
{p} nav.bl-icon-rail > .bl-icon-divider{{grid-column:1/-1;height:1px!important;width:auto!important;margin:3px 0!important}}
{p} #canvasWrap > .canvas-overlay{{left:262px!important}}
'''
common_compact = '''
{p} nav.bl-icon-rail{{display:grid!important;grid-template-columns:repeat(4,38px)!important;grid-auto-rows:38px!important;width:auto!important;gap:5px!important;padding:8px!important;max-height:calc(100% - 78px)!important;overflow-y:auto!important;align-content:start!important}}
{p} nav.bl-icon-rail > button{{width:38px!important;height:38px!important;min-height:38px!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:0!important}}
{p} nav.bl-icon-rail > button svg{{width:20px!important;height:20px!important}}
{p} nav.bl-icon-rail > .bl-icon-divider{{grid-column:1/-1;height:1px!important;width:auto!important;margin:2px 0!important}}
{p} #canvasWrap > .canvas-overlay{{left:200px!important}}
'''

DARK_ICONS='''{p} :is(#ribbonShell,nav.bl-icon-rail,#cadQuickBar,header.brandbar,nav#tabs) svg{{filter:none!important}}
{p} :is(#ribbonShell,nav.bl-icon-rail,#cadQuickBar) button svg :is(path,line,polyline,circle,rect,ellipse,polygon){{stroke:var(--sk-stroke)!important}}
{p} nav.bl-icon-rail > button:is(.active,[aria-pressed=true]) svg :is(path,line,polyline,circle,rect,ellipse,polygon){{stroke:var(--sk-onactive)!important}}
{p} #ribbonShell button.tool img{{filter:brightness(0)!important}}
'''
def skin(name, v, extra='', rail=''):
    p = P(name)
    vars_ = ';'.join(f'--sk-{k}:{val}' for k, val in v.items())
    css = f'''
/* ===== {name} ===== */
{p}{{{vars_};background:var(--sk-app)!important}}
{p} :is(header.brandbar,nav#tabs,#ribbonShell,nav.bl-icon-rail,aside.sidebar.rightside,footer.status,.cmd) :is(button,span,label,select,input,div,a,h1,strong){{font-family:var(--sk-font)!important}}
{p} header.brandbar{{background:var(--sk-bar)!important;border-bottom:1px solid var(--sk-edge)!important;box-shadow:var(--sk-barshadow,none)!important}}
{p} header.brandbar h1.brand{{color:var(--sk-brand,var(--sk-ink))!important;background:var(--sk-brandfill,none)!important;-webkit-background-clip:var(--sk-brandclip,border-box)!important;background-clip:var(--sk-brandclip,border-box)!important}}
{p} header.brandbar .mark{{border-color:var(--sk-accent)!important;color:var(--sk-accent)!important;border-radius:var(--sk-r)!important}}
{p} :is(header.brandbar,nav#tabs) :is(.btn,button.btn,select,#filename,.tab,a.tab):not([hidden]){{background:var(--sk-btn)!important;color:var(--sk-btnink,var(--sk-ink))!important;border:var(--sk-bw,1px) solid var(--sk-btnedge,var(--sk-edge))!important;border-radius:var(--sk-r)!important;box-shadow:var(--sk-btnshadow,none)!important}}
{p} :is(header.brandbar,nav#tabs) :is(.btn,.tab,a.tab,select,#filename):hover{{filter:brightness(1.15)!important}}
{p} nav#tabs{{background:var(--sk-tabs,var(--sk-bar))!important;border-bottom:1px solid var(--sk-edge)!important}}
{p} nav#tabs .tab.active,{p} nav#tabs .btn[aria-pressed=true]{{background:var(--sk-accent)!important;color:var(--sk-onaccent)!important;border-color:var(--sk-accent)!important}}
{p} #ribbonShell{{background:var(--sk-panel)!important;border:var(--sk-bw,1px) solid var(--sk-paneledge,var(--sk-edge))!important;border-radius:var(--sk-r2)!important;box-shadow:var(--sk-glow,none)!important}}
{p} #ribbonShell button.tool{{background:var(--sk-tool)!important;color:var(--sk-toolink,var(--sk-ink))!important;border:var(--sk-bw,1px) solid var(--sk-tooledge,var(--sk-edge))!important;border-radius:var(--sk-r)!important;box-shadow:var(--sk-btnshadow,none)!important}}
{p} #ribbonShell button.tool:hover{{border-color:var(--sk-accent)!important;filter:brightness(1.15)!important}}
{p} #ribbonShell button.tool :is(svg,svg *){{color:var(--sk-icon,currentColor)!important}}
{p} nav.bl-icon-rail{{background:var(--sk-panel)!important;border:var(--sk-bw,1px) solid var(--sk-paneledge,var(--sk-edge))!important;border-radius:var(--sk-r2)!important;box-shadow:var(--sk-glow,none)!important;--sk-head:var(--sk-headink,var(--sk-ink))}}
{p} nav.bl-icon-rail > button{{background:var(--sk-tool)!important;color:var(--sk-railink,var(--sk-icon,var(--sk-ink)))!important;border:var(--sk-bw,1px) solid var(--sk-tooledge,transparent)!important;border-radius:var(--sk-r)!important;box-shadow:var(--sk-btnshadow,none)!important}}
{p} nav.bl-icon-rail > button:hover{{border-color:var(--sk-accent)!important}}
{p} nav.bl-icon-rail > button:is(.active,[aria-pressed=true],.on){{background:var(--sk-active,var(--sk-accent))!important;color:var(--sk-onactive,var(--sk-onaccent))!important;border-color:var(--sk-activeedge,var(--sk-accent))!important}}
{p} nav.bl-icon-rail > .bl-icon-divider{{background:var(--sk-edge)!important}}
{p} nav.bl-icon-rail{{scrollbar-width:none!important;-ms-overflow-style:none!important;border-radius:22px!important}}
{p} nav.bl-icon-rail::-webkit-scrollbar{{display:none!important;width:0!important;height:0!important}}
{p} nav.bl-icon-rail > button.bl-skin-extra{{display:flex!important}}
{p} #cadQuickBar{{background:var(--sk-panel)!important;border:var(--sk-bw,1px) solid var(--sk-paneledge,var(--sk-edge))!important;border-radius:var(--sk-r2)!important;box-shadow:var(--sk-glow,0 8px 24px #0007)!important}}
{p} #cadQuickBar button{{color:var(--sk-icon,var(--sk-ink))!important;border-radius:var(--sk-r)!important}}
{p} #cadSpaceTabs :is(button,.cad-space-tab){{background:var(--sk-btn)!important;color:var(--sk-btnink,var(--sk-ink))!important;border:var(--sk-bw,1px) solid var(--sk-btnedge,var(--sk-edge))!important;border-radius:var(--sk-r)!important}}
{p} #cadSpaceTabs :is(.active,[aria-selected=true]){{background:var(--sk-accent)!important;color:var(--sk-onaccent)!important;border-color:var(--sk-accent)!important}}
{p} .cmd{{background:var(--sk-cmd,var(--sk-bar))!important;border-top:var(--sk-bw,1px) solid var(--sk-cmdedge,var(--sk-edge))!important;box-shadow:var(--sk-cmdglow,none)!important}}
{p} .cmd #log{{color:var(--sk-muted)!important}}
{p} .cmd .command-row{{background:var(--sk-input)!important;border:var(--sk-bw,1px) solid var(--sk-cmdedge,var(--sk-edge))!important;border-radius:var(--sk-r)!important}}
{p} .cmd .command-row :is(label,span,strong,b){{color:var(--sk-cmdlabel,var(--sk-accent))!important}}
{p} .cmd #command{{background:transparent!important;color:var(--sk-ink)!important}}
{p} footer.status{{background:var(--sk-status,var(--sk-bar))!important;border-top:1px solid var(--sk-edge)!important}}
{p} footer.status #coords{{color:var(--sk-muted)!important}}
{p} footer.status button{{background:var(--sk-chip)!important;color:var(--sk-chipink,var(--sk-ink))!important;border:var(--sk-bw,1px) solid var(--sk-chipedge,var(--sk-edge))!important;border-radius:var(--sk-r)!important;box-shadow:none!important}}
{p} footer.status button.on,{p} footer.status button[aria-pressed=true]{{background:var(--sk-chipon)!important;color:var(--sk-chiponink,var(--sk-onaccent))!important;border-color:var(--sk-chiponedge,var(--sk-chipon))!important}}
{p} footer.status .cad-snap-live{{color:var(--sk-accent)!important}}
{p} aside.sidebar.rightside .panel{{background:var(--sk-panel)!important;border:var(--sk-bw,1px) solid var(--sk-paneledge,var(--sk-edge))!important;border-radius:var(--sk-r2)!important;box-shadow:var(--sk-glow,none)!important}}
{p} aside.sidebar.rightside .panel-title{{background:var(--sk-paneltitle,transparent)!important;color:var(--sk-headink,var(--sk-ink))!important}}
{p} aside.sidebar.rightside :is(.btn,select,input){{background:var(--sk-btn)!important;color:var(--sk-btnink,var(--sk-ink))!important;border:var(--sk-bw,1px) solid var(--sk-btnedge,var(--sk-edge))!important;border-radius:var(--sk-r)!important}}
{p} aside.sidebar.rightside .arq-card{{background:var(--sk-card,var(--sk-tool))!important}}
{p} aside.sidebar.rightside .arq-card :is(span,small,b,strong,div){{color:var(--sk-cardink,var(--sk-ink))!important}}
'''
    return css + rail.format(p=p) + extra.format(p=p)

css = '''/* CAD2D3D BIM — interchangeable interfaces ("Interfaz" menu).
   The default interface is untouched: every rule below needs .app[data-bl-skin], which only
   the Interfaz menu sets (cad-skins.js). Light mode (☀) always shows the default interface.
   Commands, tools, geometry, canvas colours and the single right-hand palette column are not changed.
   Generated by tools/build-ui-skins.py (python3 tools/build-ui-skins.py cad-skins.css). */
'''
css += skin('pro', dict(app='#202327', bar='#25292e', tabs='#23272c', edge='#3a4048', ink='#e9edf1', muted='#9aa5af',
    accent='#3fc6dc', onaccent='#0c1a1e', btn='#2d3238', panel='rgba(40,45,51,.97)', tool='transparent', tooledge='transparent',
    icon='#dce3e9', input='#2a2f35', chip='#2d3238', chipon='#3a3324', chiponink='#f3c46a', chiponedge='#a8863f',
    r='8px', r2='12px', glow='0 10px 30px rgba(0,0,0,.45)', active='rgba(63,198,220,.16)', onactive='#7fe3f2', activeedge='#3fc6dc',
    cmdlabel='#3fc6dc', headink='#e9edf1', card='#2a2f35', railink='#f0c56d'),
    rail=common_labeled,
    extra='''{p} nav.bl-icon-rail > button{{color:#e8edf1!important}}
{p} nav.bl-icon-rail > button svg{{color:#f0c56d!important}}
{p} nav.bl-icon-rail > button:is(:nth-child(1),:nth-child(2),:nth-child(3)) svg{{color:#3fc6dc!important}}
''')
css += skin('minimal', dict(app='#1b1d21', bar='#1b1d21', tabs='#1b1d21', edge='#2e3238', ink='#d9dde2', muted='#8a929b',
    accent='#e3a43a', onaccent='#1b1d21', btn='transparent', btnedge='transparent', panel='#202329', tool='transparent', tooledge='transparent',
    icon='#cfd4da', input='#202329', chip='transparent', chipedge='#2e3238', chipon='#26313a', chiponink='#cfe7f3', chiponedge='#4c6575',
    r='6px', r2='10px', active='rgba(227,164,58,.14)', onactive='#f1b956', activeedge='#e3a43a', cmdlabel='#8a929b', card='#24272d'),
    rail=common_compact,
    extra='''{p}{{--cad-ribbon-visible:0px!important}}
{p} #ribbonShell,{p} #ribbonSizer{{display:none!important}}
{p} nav#tabs > button.tab:not(.active),{p} nav#tabs > button.tab.active{{display:none!important}}
{p} header.brandbar :is(.btn,select,#filename):not([hidden]){{border-color:#2e3238!important}}
{p} .cmd{{border-top-color:#2e3238!important}}
''')
css += skin('neon', dict(app='#1c1f25', bar='#1c1f25', tabs='#1c1f25', edge='#2f3540', ink='#e6f6ff', muted='#7f8fa3',
    accent='#33e0ff', onaccent='#071418', btn='#20252d', btnedge='#2f5560', panel='rgba(26,30,37,.96)', paneledge='#33e0ff',
    tool='transparent', tooledge='transparent', icon='#46f07a', input='#161a20', chip='#20252d', chipedge='#334050',
    chipon='rgba(70,240,122,.12)', chiponink='#5cff8f', chiponedge='#46f07a', r='9px', r2='14px',
    glow='0 0 0 1px rgba(51,224,255,.25),0 0 14px rgba(51,224,255,.35),0 0 26px rgba(255,60,172,.18)',
    barshadow='0 1px 0 #ff3cac,0 2px 12px rgba(255,60,172,.35)', brand='transparent',
    brandfill='linear-gradient(90deg,#33e0ff,#ff3cac)', brandclip='text', active='rgba(255,140,40,.15)', onactive='#ffa040', activeedge='#ff8c28',
    cmdedge='#33e0ff', cmdglow='0 0 14px rgba(51,224,255,.3)', cmdlabel='#46f07a', headink='#33e0ff', card='#1f242b'),
    rail=common_compact,
    extra='''{p} nav.bl-icon-rail{{border:2px solid transparent!important;background:linear-gradient(#1a1e25,#1a1e25) padding-box,linear-gradient(180deg,#33e0ff,#ff3cac 55%,#ff8c28) border-box!important;border-radius:22px!important;box-shadow:0 0 16px rgba(51,224,255,.35),0 0 28px rgba(255,60,172,.25)!important}}
{p} nav.bl-icon-rail > button:nth-child(n+9){{color:#ff4fb8!important}}
{p} nav.bl-icon-rail > button:nth-child(n+4):nth-child(-n+7){{color:#ffd23f!important}}
{p} .cmd .command-row{{border-image:linear-gradient(90deg,#33e0ff,#ff3cac) 1!important;border-width:2px!important;border-style:solid!important;box-shadow:0 0 14px rgba(51,224,255,.35),0 0 22px rgba(255,60,172,.25)!important}}
{p} nav#tabs .tab:not(.active),{p} header.brandbar .btn{{color:#7fe9ff!important}}
{p} footer.status #snapToggle,{p} footer.status #orthoToggle{{color:#ff8fd0!important}}
''')
css += skin('pop', dict(app='#22252b', bar='#26d4ec', tabs='#22252b', edge='#111', ink='#111', muted='#c5ccd4',
    accent='#ff3d9a', onaccent='#fff', btn='#ffd23f', btnedge='#111', btnink='#111', bw='2px',
    panel='#ffd23f', paneledge='#111', tool='#fff8e1', tooledge='#111', toolink='#111', icon='#111',
    input='#1e2a3a', cmd='#22252b', cmdedge='#ff3d9a', chip='#ffd23f', chipedge='#111', chipink='#111',
    chipon='#ff3d9a', chiponink='#fff', chiponedge='#111', r='8px', r2='12px',
    btnshadow='2px 2px 0 #111', glow='4px 4px 0 #111', brand='#111',
    active='#ff8a1f', onactive='#111', activeedge='#111', cmdlabel='#26d4ec', headink='#111', paneltitle='#ff3d9a',
    status='#26d4ec', card='#fff8e1', cardink='#111', railink='#111'),
    rail=common_labeled,
    extra='''{p} #filename{{background:#ff3d9a!important;color:#fff!important}}
{p} nav#tabs .tab:not(.active){{background:#26d4ec!important}}
{p} .cmd .command-row{{background:#1e2a3a!important}}
{p} .cmd #command,{p} .cmd #log{{color:#f3f6fa!important}}
{p} aside.sidebar.rightside .panel-title{{color:#fff!important;border-radius:10px 10px 0 0!important}}
{p} aside.sidebar.rightside .panel-content :is(p,small,div:not(.arq-card *)){{color:#111!important}}
{p} nav.bl-icon-rail::before{{background:#ff3d9a;color:#fff!important;border:2px solid #111;border-radius:6px;padding:3px 6px!important;justify-self:start}}
{p} :is(#ribbonShell,nav.bl-icon-rail) button svg{{color:#111!important;filter:none!important}}
{p} :is(#ribbonShell,nav.bl-icon-rail) button svg :is([stroke]:not([stroke=none]),path,line,polyline,circle,rect,ellipse,polygon){{stroke:#111!important}}
{p} :is(#ribbonShell,nav.bl-icon-rail) button svg [fill]:not([fill=none]):not([fill=transparent]){{fill:#111!important}}
{p} #ribbonShell button.tool img{{filter:brightness(0)!important}}
{p} header.brandbar :is(label,span):not(.btn *):not(select *){{color:#111!important}}
''')

css += skin('blueprint', dict(app='#0e3a6b', bar='#0b3160', tabs='#0d3666', edge='#4f80b8', ink='#eef5ff', muted='#9fbde0',
    accent='#ffffff', onaccent='#0b3160', btn='#124479', panel='rgba(17,66,122,.97)', paneledge='#8fb5e0', tool='transparent', tooledge='transparent',
    icon='#ffffff', input='#0b3160', chip='#124479', chipedge='#4f80b8', chipon='#eef5ff', chiponink='#0b3160', chiponedge='#ffffff',
    r='3px', r2='6px', active='rgba(255,255,255,.16)', onactive='#ffffff', activeedge='#ffffff', cmdlabel='#ffffff', headink='#ffffff',
    card='#124479', font='"Courier New",ui-monospace,monospace', glow='0 0 0 1px rgba(255,255,255,.08)'),
    rail=common_labeled,
    extra="""{p} nav.bl-icon-rail{{background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px)!important;background-size:12px 12px!important;border-style:dashed!important}}
{p} nav.bl-icon-rail::before{{content:"PLANO · HERRAMIENTAS"}}
""")
css += skin('drafting', dict(app='#e9e1cf', bar='#e3d9c3', tabs='#ebe3d1', edge='#b7a888', ink='#2a2722', muted='#6d6453',
    accent='#b8322a', onaccent='#ffffff', btn='#f6f1e5', btnedge='#c7b998', panel='#f4eee0', paneledge='#bfb08f', tool='transparent', tooledge='transparent',
    icon='#2a2722', stroke='#2a2722', input='#fbf8f0', chip='#f1e9d6', chipedge='#c7b998', chipon='#b8322a', chiponink='#fff', chiponedge='#8f2620',
    r='7px', r2='12px', active='#b8322a', onactive='#ffffff', activeedge='#8f2620', cmd='#e3d9c3', cmdlabel='#b8322a', headink='#2a2722',
    card='#fbf8f0', status='#e3d9c3', glow='0 6px 18px rgba(80,60,30,.18)', railink='#2a2722'),
    rail=common_labeled, extra=DARK_ICONS+"""{p} header.brandbar :is(label,span):not(.btn *):not(select *){{color:#2a2722!important}}
{p} aside.sidebar.rightside .panel-content :is(p,small,div:not(.arq-card *)){{color:#3a352c!important}}
""")
# Cápsulas: blanco, blanco rosado y amarillo pleno, contorno negro fino, rojo y azul para lo que está en uso; fichas con filetes.
css += skin('capsulas', dict(app='#e8dfdb', bar='#ffffff', tabs='#ffffff', edge='#1a1a1c', ink='#1a1a1c', muted='#57504d',
    accent='#f9c62f', onaccent='#1a1a1c', btn='#ffffff', btnedge='#1a1a1c', panel='#ffffff', paneledge='#1a1a1c', tool='transparent', tooledge='transparent',
    icon='#1a1a1c', stroke='#1a1a1c', input='#ffffff', chip='#ffffff', chipedge='#1a1a1c', chipon='#f9c62f', chiponink='#1a1a1c', chiponedge='#1a1a1c',
    r='0px', r2='0px', active='#f9c62f', onactive='#1a1a1c', activeedge='#1a1a1c', cmd='#ffffff', cmdedge='#1a1a1c', cmdlabel='#cf0a28', headink='#1a1a1c',
    card='#ffffff', status='#ffffff', railink='#1a1a1c', font='"Helvetica Neue",Inter,"Segoe UI",Arial,sans-serif'),
    rail=common_labeled, extra=DARK_ICONS+"""{p} header.brandbar h1.brand{{letter-spacing:-.03em!important;font-weight:700!important}}
{p} header.brandbar :is(label,span):not(.btn *):not(select *){{color:#1a1a1c!important}}
{p} nav#tabs .tab,{p} footer.status button,{p} nav.bl-icon-rail > button::after{{font-family:ui-monospace,"Roboto Mono",Menlo,Consolas,monospace!important;text-transform:uppercase!important;letter-spacing:.04em!important}}
{p} nav#tabs .tab:not(.active){{border-color:transparent!important}}
{p} nav#tabs > .tab.active:not([hidden]):not(#blTabNone){{background:#f9c62f!important;color:#1a1a1c!important;border-color:#1a1a1c!important}}
{p} #ribbonShell button.tool:hover,{p} nav.bl-icon-rail > button:hover{{filter:none!important;background:#fde59a!important;border-color:#1a1a1c!important}}
{p} nav.bl-icon-rail{{border-radius:0!important;border-width:1.5px!important}}
{p} nav.bl-icon-rail::before{{content:"01 / DIBUJO · DRAW";font-family:ui-monospace,"Roboto Mono",Menlo,monospace;background:#f9c62f;color:#1a1a1c!important;padding:14px 8px 6px!important;margin:0 0 4px;border:1px solid #1a1a1c}}
{p} nav.bl-icon-rail > button::after{{letter-spacing:0!important;font-size:8.5px}}
{p} aside.sidebar.rightside{{background:#e8dfdb!important}}
{p} aside.sidebar.rightside .panel{{border-width:1.5px!important}}
{p} aside.sidebar.rightside .panel-title{{background:#f9c62f!important;color:#1a1a1c!important;border-bottom:1.5px solid #1a1a1c!important;font-weight:700!important;letter-spacing:-.01em!important}}
{p} aside.sidebar.rightside .panel-content :is(p,small,div:not(.arq-card *)){{color:#1a1a1c!important}}
{p} #blToolStatus{{background:#dd0b2c!important;color:#fff!important;border-radius:0!important}}
{p} footer.status #cadSnapLive{{background:#2557d6!important;color:#fff!important;border-radius:0!important}}
{p} #cadSpaceTabs .cad-space-tab span{{background:transparent!important;color:#1a1a1c!important}}
{p} .view-tools button{{background:#fff!important;color:#1a1a1c!important;border:1.5px solid #1a1a1c!important;border-radius:0!important;box-shadow:none!important}}
{p} #canvasWrap > .canvas-overlay{{background:#fff!important;color:#1a1a1c!important;border:1.5px solid #1a1a1c!important;border-radius:0!important}}
{p} #canvasWrap > .canvas-overlay :is(span,b,strong,div,small){{color:#1a1a1c!important}}
{p} #canvasWrap > .canvas-overlay button{{background:#f9c62f!important;color:#1a1a1c!important;border-color:#1a1a1c!important;border-radius:0!important}}
{p} #ribbonShell .cad-ribbon-size{{background:#fff!important}}
{p} #ribbonShell .cad-ribbon-size button,{p} aside.sidebar.rightside .panel-title .palette-actions button{{background:#fff!important;color:#1a1a1c!important;border:1px solid #1a1a1c!important;border-radius:0!important}}
""")
# Axonométrico: papel gris cálido con puntos coral al tresbolillo, tinta negra, coral y rosa; esquinas rectas y rótulos en letra de máquina.
AXON_DOTS = 'radial-gradient(circle,rgba(255,83,72,.55) 1px,transparent 1.3px) 0 0/26px 26px,radial-gradient(circle,rgba(255,83,72,.55) 1px,transparent 1.3px) 13px 13px/26px 26px'
css += skin('axon', dict(app='#ebe9e6', bar='#ebe9e6', tabs='#ebe9e6', edge='#d9a39d', ink='#111111', muted='#5f5855',
    accent='#ff5348', onaccent='#111111', btn='#f5f3f1', btnedge='#cfc9c5', panel='#f5f3f1', paneledge='#e08a82', tool='transparent', tooledge='transparent',
    icon='#111111', stroke='#111111', input='#ffffff', chip='#f5f3f1', chipedge='#cfc9c5', chipon='#ff5348', chiponink='#111111', chiponedge='#c8372d',
    r='0px', r2='0px', active='#fbd0cb', onactive='#111111', activeedge='#ff5348', cmd='#ebe9e6', cmdedge='#e08a82', cmdlabel='#b52d24', headink='#111111',
    card='#ffffff', status='#ebe9e6', glow='0 1px 0 rgba(17,17,17,.06)', railink='#111111', font='"Helvetica Neue",Inter,"Segoe UI",Arial,sans-serif'),
    rail=common_labeled, extra=DARK_ICONS+"""{p} header.brandbar{{background:"""+AXON_DOTS+""",#ebe9e6!important}}
{p} header.brandbar h1.brand{{letter-spacing:-.03em!important;font-weight:600!important}}
{p} header.brandbar :is(label,span):not(.btn *):not(select *){{color:#111!important}}
{p} nav#tabs .tab,{p} footer.status button,{p} aside.sidebar.rightside .panel-title,{p} nav.bl-icon-rail > button::after{{font-family:ui-monospace,"Roboto Mono",Menlo,Consolas,monospace!important;text-transform:uppercase!important;letter-spacing:.06em!important}}
{p} nav#tabs .tab:not(.active){{background:transparent!important;border-color:transparent!important;border-bottom-color:#e08a82!important}}
{p} nav.bl-icon-rail{{border-radius:0!important;border-top:3px solid #ff5348!important}}
{p} nav.bl-icon-rail::before{{content:"01 · DIBUJO · DRAW";font-family:ui-monospace,"Roboto Mono",Menlo,monospace;color:#b52d24!important}}
{p} nav.bl-icon-rail > button::after{{letter-spacing:0!important;font-size:8.5px}}
{p} aside.sidebar.rightside .panel-title{{color:#b52d24!important;border-bottom:1px solid #e08a82!important}}
{p} aside.sidebar.rightside .panel-content :is(p,small,div:not(.arq-card *)){{color:#2b2726!important}}
{p} .cmd .command-row{{border-left:3px solid #ff5348!important}}
{p} nav#tabs > .tab.active:not([hidden]):not(#blTabNone){{background:#ff5348!important;color:#111!important;border-color:#c8372d!important}}
{p} aside.sidebar.rightside{{background:"""+AXON_DOTS+""",#ebe9e6!important}}
{p} #blToolStatus,{p} footer.status #cadSnapLive{{background:#111!important;color:#ffb3ac!important;border-radius:0!important}}
{p} #cadSpaceTabs .cad-space-tab span{{background:transparent!important;color:#111!important}}
{p} .view-tools button{{background:#f5f3f1!important;color:#111!important;border:1px solid #e08a82!important;border-radius:0!important;box-shadow:none!important}}
{p} #canvasWrap > .canvas-overlay{{background:#f5f3f1!important;color:#111!important;border:1px solid #e08a82!important;border-radius:0!important}}
{p} #canvasWrap > .canvas-overlay :is(span,b,strong,div,small){{color:#111!important}}
{p} #canvasWrap > .canvas-overlay button{{background:#ff5348!important;color:#111!important;border-color:#c8372d!important;border-radius:0!important}}
{p} #ribbonShell .cad-ribbon-size{{background:#ebe9e6!important}}
{p} #ribbonShell .cad-ribbon-size button,{p} aside.sidebar.rightside .panel-title .palette-actions button{{background:#f5f3f1!important;color:#111!important;border:1px solid #e08a82!important;border-radius:0!important}}
{p} :is(header.brandbar,nav#tabs) :is(.btn,.tab,a.tab,select,#filename):hover,{p} #ribbonShell button.tool:hover{{filter:none!important;background:#fbd0cb!important}}
""")
css += skin('concrete', dict(app='#2a2b2d', bar='#38393c', tabs='#323336', edge='#56575b', ink='#e7e4de', muted='#a3a19b',
    accent='#ff7a1a', onaccent='#1d1d1d', btn='#45464a', panel='#3d3e42', tool='transparent', tooledge='transparent',
    icon='#e7e4de', input='#2f3033', chip='#45464a', chipon='#ff7a1a', chiponink='#1d1d1d',
    r='2px', r2='4px', active='rgba(255,122,26,.18)', onactive='#ffa160', activeedge='#ff7a1a', cmdlabel='#ff7a1a', card='#45464a',
    glow='0 8px 22px rgba(0,0,0,.45)'),
    rail=common_compact,
    extra="""{p} nav.bl-icon-rail{{border-left:4px solid #ff7a1a!important;border-radius:4px!important}}
""")
css += skin('bauhaus', dict(app='#1d1d1b', bar='#efeadb', tabs='#e5dfcd', edge='#111', ink='#111', muted='#555',
    accent='#d62828', onaccent='#fff', btn='#efeadb', btnedge='#111', bw='2px', panel='#efeadb', paneledge='#111', tool='#efeadb', tooledge='transparent',
    icon='#111', stroke='#111', input='#1d1d1b', chip='#efeadb', chipedge='#111', chipon='#1d4e9e', chiponink='#fff', chiponedge='#111',
    r='0px', r2='0px', active='#f2c230', onactive='#111', activeedge='#111', cmd='#1d1d1b', cmdedge='#d62828', cmdlabel='#f2c230', headink='#111',
    paneltitle='#d62828', status='#efeadb', card='#fff', cardink='#111', railink='#111', glow='6px 6px 0 #1d4e9e'),
    rail=common_labeled, extra=DARK_ICONS+"""{p} nav.bl-icon-rail{{border-radius:0!important}}
{p} nav.bl-icon-rail::before{{content:"BAUHAUS · FORMA";background:#d62828;color:#fff!important;padding:3px 6px!important;justify-self:start}}
{p} header.brandbar :is(label,span):not(.btn *):not(select *){{color:#111!important}}
{p} nav#tabs .tab:nth-child(3n+1):not(.active){{background:#f2c230!important}}
{p} .cmd #command,{p} .cmd #log{{color:#efeadb!important}}
{p} aside.sidebar.rightside .panel-title{{color:#fff!important}}
{p} aside.sidebar.rightside .panel-content :is(p,small,div:not(.arq-card *)){{color:#111!important}}
{p} :is(header.brandbar,nav#tabs,#ribbonShell,nav.bl-icon-rail,aside.sidebar.rightside) :is(button,span,div,a,strong){{text-transform:uppercase;letter-spacing:.03em}}
""")
css += skin('terminal', dict(app='#040704', bar='#060a06', tabs='#060a06', edge='#1c4d24', ink='#4dff6a', muted='#2e9e42',
    accent='#4dff6a', onaccent='#031203', btn='#071007', btnedge='#1c4d24', panel='#071007', paneledge='#2a7a38', tool='transparent', tooledge='transparent',
    icon='#4dff6a', stroke='#4dff6a', input='#030603', chip='#071007', chipedge='#1c4d24', chipink='#4dff6a', chipon='#4dff6a', chiponink='#031203',
    r='2px', r2='3px', active='rgba(77,255,106,.16)', onactive='#4dff6a', activeedge='#4dff6a', cmdlabel='#4dff6a', headink='#4dff6a', card='#071007',
    cardink='#4dff6a', font='ui-monospace,"Courier New",monospace', glow='0 0 12px rgba(77,255,106,.18)'),
    rail=common_compact, extra=DARK_ICONS+"""{p} *{{text-shadow:0 0 4px rgba(77,255,106,.35)}}
{p} aside.sidebar.rightside .arq-card img{{filter:invert(1) sepia(1) saturate(4) hue-rotate(75deg)!important}}
""")
css += skin('contrast', dict(app='#000', bar='#000', tabs='#000', edge='#ffffff', ink='#ffffff', muted='#ffffff',
    accent='#ffd400', onaccent='#000', btn='#000', btnedge='#ffffff', bw='2px', panel='#000', paneledge='#ffffff', tool='#000', tooledge='#ffffff',
    icon='#ffffff', stroke='#ffffff', input='#000', chip='#000', chipedge='#ffffff', chipon='#ffd400', chiponink='#000', chiponedge='#ffd400',
    r='6px', r2='12px', active='#ffd400', onactive='#000', activeedge='#ffd400', cmdedge='#ffd400', cmdlabel='#ffd400', headink='#ffd400', card='#000'),
    rail=common_labeled, extra=DARK_ICONS+"""{p} :is(header.brandbar,nav#tabs,footer.status,nav.bl-icon-rail) :is(button,a,span){{font-weight:700!important}}
{p} :is(button,a,select,input):focus-visible{{outline:3px solid #ffd400!important;outline-offset:2px!important}}
""")
open(out, 'w').write(css)
print(len(css))
