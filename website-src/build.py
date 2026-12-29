import html, json, re, shutil, sys, zipfile, hashlib
from pathlib import Path
import segno
from karte import KARTE
H = Path(__file__).parent; e = html.escape
BAU = {  # Silhouetten auf 84x74, Boden bei y=74: Form, Fenster
 'eiffel':('M41 2h2l1.6 24C46 44 51 58 62 74H50c-1-7-4-10-8-10s-7 3-8 10H22c11-16 16-30 17.4-48zM33 45h18v3H33zM29 57h26v3H29z',[]),
 'curve':('M20 74C20 40 32 22 60 18v56z',[(40,34),(48,34),(40,44),(48,44),(32,54),(40,54),(48,54)]),
 'slant':('M27 74V30L55 10v64z',[(34,36),(42,36),(34,46),(42,46),(34,56),(42,56)]),
 'twin':('M20 74V22h16v52zM46 74V12h18v62z',[(25,30),(25,40),(25,50),(52,20),(52,30),(52,40),(52,50)]),
 'dome':('M16 74V50h8c0-7 3-10 6-12v-4h1v4c1 0 2 1 3 2 1-9 4-14 7-16V14h2v10c3 2 6 7 7 16 1-1 2-2 3-2v-4h1v4c3 2 6 5 6 12h8v24z',[(39,48),(45,48),(28,58),(56,58)]),
 'step':('M16 74V44h14V28h14V14h16v60z',[(49,22),(49,32),(36,38),(49,42),(22,52),(36,52),(49,52)]),
 'arc':('M14 74V30h-2v-5h60v5h-2v44H54V58a12 12 0 0 0-24 0v16z',[]),
 'notre':('M18 74V20h15v18h18V20h15v54H49V60a7 7 0 0 0-14 0v14z',[(23,28),(57,28),(40,44)]),
 'tower':('M28 74V10h28v64z',[(34,17),(46,17),(34,27),(46,27),(34,37),(46,37),(34,47),(46,47),(34,57),(46,57)]),
 'block':('M14 74V34h56v40H56V46H28v28z',[(18,40),(62,40)]),
 'needle':('M36 74V30l5-24h2l5 24v44z',[(40,36),(40,46),(40,56)]),
 'pyramid':('M10 74 42 34l32 40z',[(40,50),(32,60),(40,60),(48,60)])}
KURZLINK = {'shisha':'shisha','softdrinks':'softdrinks','cocktails':'cocktails','shakes':'shakes','longdrinks':'longdrinks','biere':'biere','hotdrinks':'heisses','snacks':'snacks','wlan':'wlan'}
WLAN, WORT = 'Mon Ami Gast', 'meinfreund1'
UMSATZ = {'de':'Alle Preise in Euro inklusive Mehrwertsteuer.','en':'All prices in euros including VAT.'}

def seite(la, ziel):
    en = la == 'en'; i = int(en)
    t = lambda x: x if isinstance(x, str) else x[i]
    p = lambda v: '' if not v else (v[:2] if v[0]=='+' else '') + (f"€{v.lstrip('+ ').replace(',', '.')}" if en else f"{v.lstrip('+ ')} €")
    mass = lambda m: m.replace(',', '.') if en else m
    def li(a):
        n, d, x, g, pr = a; d = x if en else d
        return f'<li><span class="name">{e(t(n))}' + (f'<span class="mass">{mass(g)}</span>' if g else '') + f'</span><span class="preis">{p(pr)}</span>' + (f'<span class="dazu">{e(d)}</span>' if d else '') + '</li>'
    liste = lambda l: '<ul class="liste">' + ''.join(map(li, l)) + '</ul>'
    def gruppe(k):
        kopf = f'<h2>{e(k[la])}</h2>'
        if k.get('text'): kopf += f'<p>{e(t(k["text"]))}</p>'
        if k.get('happy'): kopf += f'<p class="hh">' + (f'Happy hour, Fridays 8 to 10 pm: {p(k["happy"])}' if en else f'Happy Hour, freitags 20 bis 22 Uhr: {p(k["happy"])}') + '</p>'
        if k.get('spalten'):
            c = f'<table><thead><tr><th scope="col"><span class="weg">{"Drink" if en else "Getränk"}</span></th><th scope="col">{k["spalten"][0]}</th><th scope="col">{t(k["spalten"][1])}</th></tr></thead><tbody>' + ''.join(f'<tr><td>{e(a[0])}</td><td>{p(a[3])}</td><td>{p(a[4])}</td></tr>' for a in k['items']) + '</tbody></table>'
        else: c = liste(k['items'])
        if k.get('extra'): c += f'<h3 class="unter">{e(t(k["extra_titel"]))}</h3>' + liste(k['extra'])
        return f'<section class="gruppe" id="{k["id"]}"><div class="gruppe-kopf"><div>{kopf}</div></div><div>{c}</div></section>'
    def haus(k):
        f, w = BAU[k['bau']]
        return f'<a class="haus" href="#{k["id"]}"><svg viewBox="0 0 84 74" aria-hidden="true"><path class="bau" fill-rule="evenodd" d="{f}"/>' + ''.join(f'<rect class="fenster" x="{x}" y="{y}" width="4" height="5"/>' for x, y in w) + f'</svg>{e(t(k["kurz"]))}</a>'
    qr = segno.make(f'WIFI:T:WPA;S:{WLAN};P:{WORT};;', error='m').svg_inline(border=0, omitsize=True, dark='#14181a')
    T = dict(de=dict(titel="Mon'Ami Gütersloh | Hookah, Lounge, Bar", besch="Mon'Ami in Gütersloh: Lounge und Bar in der Eickhoffstraße 46. Komplette Karte mit Preisen, Happy Hour am Freitag und Live-Sport.", h1='Lounge und Bar in Gütersloh, Eickhoffstraße 46', k='Karte ansehen', r='Route planen', nk='Karte', nb='Öffnungszeiten', sp='English', spz='index_en.html', zu='Zur Karte springen',
        hh='Happy Hour am Freitag, 20 bis 22 Uhr', hj='Läuft gerade', h1a='Cocktails', h2a='Alkoholfreie Cocktails', kt='Die Karte', kp=UMSATZ['de']+' Alkohol und Shisha nur für Erwachsene.', lt='Unter der Skyline', lp='Samtsessel, tiefe Sofas und Paris an der Wand.', st='Fußball live und in HD', sx='Champions League und Bundesliga laufen bei uns auf den Bildschirmen.', cl='Champions League', bl='Bundesliga', ab='ab {} Uhr', c1='18:45', c2='15:00',
        oz='Öffnungszeiten', a='Sonntag bis Donnerstag', b='Freitag und Samstag', z1='18 bis 1 Uhr', z2='18 bis 3 Uhr', fe='Silvester (31.12.) geschlossen. Neujahr (1.1.) ab 19 Uhr.', fi='So findest du uns', wt='WLAN für Gäste', wn='Netz', wk='Kennwort', wb='Kennwort kopieren', wq='WLAN-Code scannen', agb='AGB', im='Impressum', da='Datenschutzerklärung',
        al=['Sofa, Shisha und Limonade vor der beleuchteten Paris-Skyline im Mon\'Ami','Sessel und Sofa unter der beleuchteten Paris-Skyline','Orangefarbene Samtsessel mit blauem Bodenlicht','Eingang des Mon\'Ami bei Nacht mit leuchtendem Schriftzug']),
     en=dict(titel="Mon'Ami Gütersloh | Hookah, Lounge, Bar", besch="Mon'Ami in Gütersloh, Germany: lounge and bar at Eickhoffstraße 46. Full menu with prices, happy hour on Fridays and live sport.", h1='Lounge and bar in Gütersloh, Eickhoffstraße 46', k='See the menu', r='Get directions', nk='Menu', nb='Opening hours', sp='Deutsch', spz='index.html', zu='Skip to menu',
        hh='Happy hour on Fridays, 8 to 10 pm', hj='On right now', h1a='Cocktails', h2a='Alcohol-free cocktails', kt='The menu', kp=UMSATZ['en']+' Alcohol and shisha for adults only.', lt='Under the skyline', lp='Velvet armchairs, deep sofas and Paris on the wall.', st='Football live and in HD', sx='We show the Champions League and the Bundesliga on our screens.', cl='Champions League', bl='Bundesliga', ab='from {}', c1='6:45 pm', c2='3 pm',
        oz='Opening hours', a='Sunday to Thursday', b='Friday and Saturday', z1='6 pm to 1 am', z2='6 pm to 3 am', fe="Closed on New Year's Eve (31 Dec). Open from 7 pm on New Year's Day (1 Jan).", fi='How to find us', wt='Wi-Fi for guests', wn='Network', wk='Password', wb='Copy password', wq='Scan the Wi-Fi code', agb='Terms', im='Legal notice (German)', da='Privacy policy (German)',
        al=["Sofa, shisha and lemonade in front of the illuminated Paris skyline at Mon'Ami",'Armchairs and sofa under the illuminated Paris skyline','Orange velvet armchairs with blue floor lighting',"The entrance of Mon'Ami at night with its glowing sign"]))[la]
    agb = ['Laut Gesetz gilt folgendes: Siegelbruch, § 25 Abs. 1 Satz 1 TabStG. Die Kleinverpackungen dürfen nicht geöffnet und das Steuerzeichen darf nicht beschädigt werden.','Ausnahmen: Packungen, die nicht Feinschnitt oder Zigaretten enthalten, dürfen zur Kontrolle bzw. zur Verteilung kostenloser Proben geöffnet werden.','§ 25 Abs. 1 Satz TabStG: (5) Rauchtabak ist Feinschnitt, wenn mehr als 25 Prozent des Gewichts der Tabakteile weniger als 1,5 Millimeter lang oder breit.','Mit dem Betreten des Lokals und dem Bestellen einer Shisha erklären Sie sich einverstanden.'] if not en else ['According to the law, the following applies: Breach of seal, § 25 para. 1 sentence 1 TabStG. The small packages must not be opened and the tax mark must not be damaged.','Exceptions: Packs that do not contain fine cut or cigarettes may be opened for inspection or distribution of free samples.','§ 25 (1) TabStG: (5) Smoking tobacco is fine cut if more than 25 percent of the weight of the tobacco parts is less than 1.5 millimetres long or wide.','By entering the premises and ordering a shisha you agree.']
    ld = json.dumps({'@context':'https://schema.org','@type':'BarOrPub','name':"Mon'Ami",'url':'https://monami-gt.de/','image':'https://monami-gt.de/img/share.jpg','address':{'@type':'PostalAddress','streetAddress':'Eickhoffstraße 46','postalCode':'33330','addressLocality':'Gütersloh','addressCountry':'DE'},'openingHoursSpecification':[{'@type':'OpeningHoursSpecification','dayOfWeek':['Sunday','Monday','Tuesday','Wednesday','Thursday'],'opens':'18:00','closes':'01:00'},{'@type':'OpeningHoursSpecification','dayOfWeek':['Friday','Saturday'],'opens':'18:00','closes':'03:00'}],'sameAs':['https://www.instagram.com/monamiguetersloh/','https://www.facebook.com/monami.guetersloh/']}, ensure_ascii=False)
    karte_url = 'https://www.google.com/maps/dir/?api=1&amp;destination=Mon%27Ami%2C+Eickhoffstra%C3%9Fe+46%2C+33330+G%C3%BCtersloh'
    hp = {k['id']: k.get('happy') for k in KARTE}
    return f'''<!doctype html>
<html lang="{la}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(T['titel'])}</title>
<meta name="description" content="{e(T['besch'])}">
<link rel="canonical" href="https://monami-gt.de/{'index_en.html' if en else ''}">
<link rel="alternate" hreflang="de" href="https://monami-gt.de/"><link rel="alternate" hreflang="en" href="https://monami-gt.de/index_en.html">
<meta property="og:title" content="{e(T['titel'])}"><meta property="og:description" content="{e(T['besch'])}"><meta property="og:image" content="https://monami-gt.de/img/share.jpg"><meta property="og:type" content="website">
<meta name="theme-color" content="#2b3034">
<link rel="icon" href="img/icon.png"><link rel="apple-touch-icon" href="img/icon.png">
<link rel="preload" href="img/jost.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="img/lounge.webp" as="image">
<link rel="stylesheet" href="stil.css?{V}">
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="sprung" href="#karte">{T['zu']}</a>
<header class="start">
<div class="kopf"><nav class="innen" aria-label="{'Main' if en else 'Hauptmenü'}"><a href="#karte">{T['nk']}</a><a href="#besuch">{T['nb']}</a><a href="{T['spz']}" hreflang="{'de' if en else 'en'}" lang="{'de' if en else 'en'}">{T['sp']}</a></nav></div>
<div class="start-bild"><img src="img/lounge.webp" width="1152" height="1070" alt="{e(T['al'][0])}" fetchpriority="high"></div>
<div class="innen"><div class="start-text">
<img class="logo" src="img/logo.webp" width="900" height="461" alt="Mon'Ami Hookah Lounge Bar">
<h1>{T['h1']}</h1>
<p class="offen" id="offen">{T['b']+': '+T['z2']}</p>
<div class="knoepfe"><a class="knopf" href="#karte">{T['k']}</a><a class="knopf still" href="{karte_url}" target="_blank" rel="noopener">{T['r']}</a></div>
</div></div>
</header>
<main>
<section class="happy"><div class="innen"><h2>{T['hh']}<span id="happy-jetzt" hidden>. {T['hj']}</span></h2><ul><li>{T['h1a']} <b>{p(hp['cocktails'])}</b></li><li>{T['h2a']} <b>{p(hp['alkoholfrei'])}</b></li></ul></div></section>
<div class="karte" id="karte">
<div class="innen karte-kopf"><h2>{T['kt']}</h2><p class="leise" style="margin-top:10px">{T['kp']}</p></div>
<nav class="skyline" aria-label="{'Menu sections' if en else 'Bereiche der Karte'}"><div class="skyline-bahn">{''.join(map(haus, KARTE))}</div></nav>
<div class="innen">{''.join(map(gruppe, KARTE))}</div>
</div>
<section class="lounge"><div class="innen">
<h2>{T['lt']}</h2><p class="leise" style="margin-top:12px;font-size:1.2rem">{T['lp']}</p>
<div class="bilder"><img src="img/skyline.webp" width="810" height="1080" loading="lazy" alt="{e(T['al'][1])}"><img src="img/sessel.webp" width="810" height="825" loading="lazy" alt="{e(T['al'][2])}"><img src="img/aussen.webp" width="645" height="862" loading="lazy" alt="{e(T['al'][3])}"></div>
<div class="sport"><div><h2>{T['st']}</h2><p class="leise" style="margin-top:12px">{T['sx']}</p></div><dl><dt>{T['cl']}</dt><dd>{T['ab'].format(T['c1'])}</dd><dt>{T['bl']}</dt><dd>{T['ab'].format(T['c2'])}</dd></dl></div>
</div></section>
<section class="besuch" id="besuch"><div class="innen">
<div class="besuch-raster">
<div><h2>{T['oz']}</h2><table class="zeiten"><tr><th scope="row">{T['a']}</th><td>{T['z1']}</td></tr><tr><th scope="row">{T['b']}</th><td>{T['z2']}</td></tr></table><p class="hinweis" id="feiertag" hidden>{T['fe']}</p></div>
<div><h2>{T['fi']}</h2><address>Mon'Ami<br>Eickhoffstraße 46<br>33330 Gütersloh</address><div class="wege"><a class="knopf" href="{karte_url}" target="_blank" rel="noopener">{T['r']}</a><a class="knopf still" href="https://www.instagram.com/monamiguetersloh/" target="_blank" rel="noopener">Instagram</a><a class="knopf still" href="https://www.facebook.com/monami.guetersloh/" target="_blank" rel="noopener">Facebook</a></div></div>
</div>
<div class="wlan" id="wlan"><div role="img" aria-label="{T['wq']}">{qr}</div><div><h3>{T['wt']}</h3><dl><dt>{T['wn']}</dt><dd>{WLAN}</dd><dt>{T['wk']}</dt><dd>{WORT}</dd></dl><button type="button" id="wlan-kopie" data-wort="{WORT}">{T['wb']}</button></div></div>
</div></section>
</main>
<footer><div class="innen"><details><summary>{T['agb']}</summary>{''.join(f'<p>{e(x)}</p>' for x in agb)}</details><nav aria-label="{'Legal' if en else 'Rechtliches'}"><a href="impressum.html">{T['im']}</a><a href="datenschutz.html">{T['da']}</a></nav></div></footer>
<script src="skript.js?{V}" defer></script>
</body>
</html>
'''

def text(titel, inhalt): return f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{titel} | Mon'Ami Gütersloh</title><meta name="theme-color" content="#2b3034"><link rel="icon" href="img/icon.png"><link rel="stylesheet" href="stil.css?{V}"></head>
<body><main class="innen"><div class="text"><a href="index.html"><img class="logo" src="img/logo.webp" width="900" height="461" alt="Mon'Ami, zur Startseite"></a><h1>{titel}</h1>{inhalt}</div></main></body></html>
'''
def abschnitt(n):
    s = html.unescape(re.sub(r'<br ?/?>|</(p|div|h\d)>', '\n', (H/'impressum_alt.html').read_text(errors='replace'))); s = re.sub(r'\s*\n\s*', '\n', re.sub(r'<[^>]+>', '', s))
    return s
IMP = '''<h2>Angaben gemäß § 5 DDG</h2><p>Mon'Ami<br>Eickhoffstraße 46<br>33330 Gütersloh</p>
<h2>Vertreten durch</h2><p>Martin Aydin<br>Im Dornbusch 23c<br>33330 Gütersloh</p>
<h2>Kontakt</h2><p>Telefon: <a href="tel:+4916092948951">0160 92948951</a><br>E-Mail: <a href="mailto:m.aydin93@icloud.com">m.aydin93@icloud.com</a></p>
<h2>Aufsichtsbehörde</h2><p>Stadt Gütersloh</p>'''
def impressum():
    s = abschnitt('x'); a, b, c = s.index('Haftung für Inhalte'), s.index('Haftung für Links'), s.index('Datenschutz', s.index('Haftung für Links'))
    f = lambda x: e(' '.join(x.split('\n')[1:]).strip()).replace('§ 7 Abs.1 TMG','§ 7 Abs. 1 DDG').replace('§§ 8 bis 10 TMG','§§ 8 bis 10 DDG')
    w = 'Der Nutzung von im Rahmen der Impressumspflicht veröffentlichten Kontaktdaten durch Dritte zur Übersendung von nicht ausdrücklich angeforderter Werbung und Informationsmaterialien wird hiermit ausdrücklich widersprochen. Die Betreiber der Seiten behalten sich ausdrücklich rechtliche Schritte im Falle der unverlangten Zusendung von Werbeinformationen, etwa durch Spam-Mails, vor.'
    return IMP + f'<h2>Haftung für Inhalte</h2><p>{f(s[a:b])}</p><h2>Haftung für Links</h2><p>{f(s[b:c])}</p><h2>Widerspruch gegen Werbung</h2><p>{w}</p>'
def datenschutz(host):
    hosting = {'strato':'Diese Website liegt bei der Strato GmbH, Otto-Ostrowski-Straße 7, 10249 Berlin. Beim Aufruf erfasst Strato technisch notwendige Zugriffsdaten (Server-Logfiles), darunter die IP-Adresse, Zeitpunkt, aufgerufene Seite und Angaben zum Browser. Näheres steht in der <a href="https://www.strato.de/datenschutz/">Datenschutzerklärung von Strato</a>.',
      'github':'Diese Vorschau liegt bei GitHub Pages (GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, USA). Beim Aufruf verarbeitet GitHub technisch notwendige Zugriffsdaten, darunter die IP-Adresse. Näheres steht in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzerklärung von GitHub</a>.'}[host]
    return f'''<h2>Verantwortlich</h2><p>Martin Aydin<br>Mon'Ami, Eickhoffstraße 46, 33330 Gütersloh<br>Telefon: 0160 92948951<br>E-Mail: m.aydin93@icloud.com</p>
<h2>Hosting</h2><p>{hosting}</p><p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist, die Website sicher und zuverlässig bereitzustellen.</p>
<h2>Keine Cookies, kein Tracking</h2><p>Diese Website setzt keine Cookies und nutzt keine Analyse- oder Werbedienste. Schriften, Bilder und Programme liegen auf demselben Server. Beim Lesen der Seite werden deshalb keine Daten an andere Anbieter übertragen.</p>
<h2>Links zu anderen Anbietern</h2><p>Wir verlinken auf Google Maps, Instagram und Facebook. Erst wenn du einen solchen Link antippst, gelangst du zu diesem Anbieter. Dann gilt dessen Datenschutzerklärung.</p>
<h2>Kontakt per Telefon oder E-Mail</h2><p>Wenn du uns anrufst oder schreibst, verarbeiten wir deine Angaben, um dein Anliegen zu beantworten (Art. 6 Abs. 1 lit. b oder f DSGVO). Wir löschen sie, sobald sie nicht mehr gebraucht werden und keine gesetzlichen Aufbewahrungsfristen entgegenstehen.</p>
<h2>Deine Rechte</h2><p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit.</p><p><strong>Widerspruchsrecht: Einer Verarbeitung auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen.</strong></p><p>Außerdem kannst du dich bei einer Aufsichtsbehörde beschweren. In Nordrhein-Westfalen ist das die Landesbeauftragte für Datenschutz und Informationsfreiheit (LDI NRW).</p>
<h2>Verschlüsselung</h2><p>Die Seite wird verschlüsselt übertragen. Das erkennst du an „https“ in der Adresszeile.</p>'''
def weiter(ziel): return f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Mon\'Ami</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={ziel}"><script>location.replace({json.dumps(ziel)})</script></head><body><a href="{ziel}">Weiter zur Karte</a></body></html>'

V = hashlib.md5((H/'stil.css').read_bytes() + (H/'skript.js').read_bytes()).hexdigest()[:8]
def baue(out, host):
    out = Path(out); shutil.rmtree(out, ignore_errors=True); shutil.copytree(H/'img', out/'img')
    for f in ('stil.css', 'skript.js'): shutil.copy(H/f, out/f)
    w = lambda n, s: (out/n).write_text(s, encoding='utf-8')
    w('index.html', seite('de', host)); w('index_en.html', seite('en', host)); w('impressum.html', text('Impressum', impressum())); w('datenschutz.html', text('Datenschutz\u00aderklärung', datenschutz(host)))
    for alt, neu in KURZLINK.items(): w(f'{alt}.html', weiter(f'index.html#{neu}')); w(f'{alt}_en.html', weiter(f'index_en.html#{neu}'))
baue(H.parent/'website', 'github')
baue('/home/claude/MonAmi-Website', 'strato')
with zipfile.ZipFile('/home/claude/MonAmi-Website.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(Path('/home/claude/MonAmi-Website').rglob('*')):
        if f.is_file(): z.write(f, f.relative_to('/home/claude/MonAmi-Website'))
print('gebaut', V, sum(len(k['items']) + len(k.get('extra', [])) for k in KARTE), 'Artikel')
