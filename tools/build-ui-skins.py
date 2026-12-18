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

def skin(name, v, extra='', rail=''):
    p = P(name)
    vars_ = ';'.join(f'--sk-{k}:{val}' for k, val in v.items())
    css = f'''
/* ===== {name} ===== */
{p}{{{vars_};background:var(--sk-app)!important}}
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
open(out, 'w').write(css)
print(len(css))
