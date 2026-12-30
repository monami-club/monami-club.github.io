import html, json, re, shutil, subprocess, sys, zipfile, hashlib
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

BEWERTEN = 'https://search.google.com/local/writereview?placeid=ChIJ7QFPGpQlukcR0YKhEkvZakw'
KANAELE = [('Instagram', '@monamiguetersloh', 'https://www.instagram.com/monamiguetersloh/'), ('TikTok', '@monami.guetersloh', 'https://www.tiktok.com/@monami.guetersloh'), ('Facebook', 'monami.guetersloh', 'https://www.facebook.com/monami.guetersloh/')]
def seite(la, ziel):
    en = la == 'en'; i = int(en)
    t = lambda x: x if isinstance(x, str) else x[i]
    p = lambda v: '' if not v else (v[:2] if v[0]=='+' else '') + (f"€{v.lstrip('+ ').replace(',', '.')}" if en else f"{v.lstrip('+ ')} €")
    mass = lambda m: m.replace(',', '.') if en else m
    def li(a):
        n, d, x, g, pr = a; d = x if en else d
        return f'<li><span class="name">{e(t(n))}' + (f'<span class="mass">{mass(g)}</span>' if g else '') + f'</span><span class="preis">{p(pr)}</span>' + (f'<span class="dazu">{e(d)}</span>' if d else '') + '</li>'
    liste = lambda l: '<ul class="liste">' + ''.join(map(li, l)) + '</ul>'
    hh = lambda v: (f'Happy hour, Fridays 8 to 10 pm: {p(v)}' if en else f'Happy Hour, freitags 20 bis 22 Uhr: {p(v)}')
    def gruppe(k):
        wort = k[la]; lang = max(map(len, wort.split(' ' if '&' not in wort else '|')))
        neben = (f'<p>{e(t(k["text"]))}</p>' if k.get('text') else '') + (f'<p class="hh">{hh(k["happy"])}</p>' if k.get('happy') else '')
        if k.get('spalten'):
            c = f'<table><thead><tr><th scope="col"><span class="weg">{"Drink" if en else "Getränk"}</span></th><th scope="col">{k["spalten"][0]}</th><th scope="col">{t(k["spalten"][1])}</th></tr></thead><tbody>' + ''.join(f'<tr><td>{e(a[0])}</td><td>{p(a[3])}</td><td>{p(a[4])}</td></tr>' for a in k['items']) + '</tbody></table>'
        else: c = liste(k['items'])
        if k.get('extra'): c += f'<h3>{e(t(k["extra_titel"]))}</h3>' + liste(k['extra'])
        return f'<section class="gang" id="{k["id"]}"><div class="gang-buehne"><h2 class="riesig" style="--n:{lang}">{e(wort)}</h2><div class="ding" data-ding="{k["ding"]}" aria-hidden="true"></div></div><div class="gang-liste">{neben}{c}</div></section>'
    def haus(k):
        f, w = BAU[k['bau']]
        return f'<a class="haus" href="#{k["id"]}"><svg viewBox="0 0 84 74" aria-hidden="true"><path class="bau" fill-rule="evenodd" d="{f}"/>' + ''.join(f'<rect class="fenster" x="{x}" y="{y}" width="4" height="5"/>' for x, y in w) + f'</svg>{e(t(k["kurz"]))}</a>'
    qr = segno.make(f'WIFI:T:WPA;S:{WLAN};P:{WORT};;', error='m').svg_inline(border=0, omitsize=True, dark='#0a0c0e')
    T = dict(de=dict(titel="Mon'Ami Gütersloh | Hookah, Lounge, Bar", besch="Mon'Ami in Gütersloh, Eickhoffstraße 46. Karte mit allen Preisen, Öffnungszeiten, Happy Hour am Freitag und Fußball live.", h1='Eickhoffstraße 46, Gütersloh', k='Zur Karte', r='Route', nk='Karte', nb='Öffnungszeiten', sp='EN', spw='English', spz='index_en.html', zu='Zur Karte springen', rein='Komm rein',
        s1='Shisha', s1z=[('Jede Sorte','17,00'),('Mischpfeife','19,00'),("Mon'Ami Spezial",'21,00')], s2='Shisha Update', s2t='Wir füllen deine Shisha wieder auf.', s3='Cocktails', s3z=[('Mit Alkohol','8,50'),('Ohne Alkohol','7,50')], hht='Happy Hour', hhz='Freitag, 20 bis 22 Uhr', hj='Läuft gerade', kp='Alle Preise inklusive Mehrwertsteuer.',
        lt='Der Laden', st='Fußball live', cl='Champions League', bl='Bundesliga', c1='ab 18:45 Uhr', c2='ab 15:00 Uhr', bt="Wie war's?", bs='Deine Bewertung steht direkt bei Google.', bk='Bewertung schreiben', bb='Bewerten', an='Anrufen', fo='Folgt uns', oz='Geöffnet', a='Sonntag bis Donnerstag', b='Freitag und Samstag', z1='18 bis 1 Uhr', z2='18 bis 3 Uhr', fe='31.12. geschlossen. 1.1. ab 19 Uhr.', wt='WLAN', wb='Kennwort kopieren', wq='WLAN-Code scannen', agb='AGB', im='Impressum', da='Datenschutz', dreh='Drehen',
        al=['Sofa und Sessel unter der leuchtenden Paris-Skyline','Orangefarbene Samtsessel mit blauem Licht am Boden','Eingang bei Nacht mit leuchtendem Mon\'Ami-Schriftzug']),
     en=dict(titel="Mon'Ami Gütersloh | Hookah, Lounge, Bar", besch="Mon'Ami in Gütersloh, Germany, Eickhoffstraße 46. Menu with all prices, opening hours, happy hour on Fridays and live football.", h1='Eickhoffstraße 46, Gütersloh', k='See the menu', r='Directions', nk='Menu', nb='Opening hours', sp='DE', spw='Deutsch', spz='index.html', zu='Skip to menu', rein='Come in',
        s1='Shisha', s1z=[('Any flavour','17,00'),('Mixed bowl','19,00'),("Mon'Ami Special",'21,00')], s2='Shisha Update', s2t='We refill your shisha.', s3='Cocktails', s3z=[('With alcohol','8,50'),('Without alcohol','7,50')], hht='Happy hour', hhz='Friday, 8 to 10 pm', hj='On right now', kp='All prices including VAT.',
        lt='The place', st='Live football', cl='Champions League', bl='Bundesliga', c1='from 6:45 pm', c2='from 3 pm', bt='How was it?', bs='Your review goes straight to Google.', bk='Write a review', bb='Review us', an='Call', fo='Follow us', oz='Open', a='Sunday to Thursday', b='Friday and Saturday', z1='6 pm to 1 am', z2='6 pm to 3 am', fe='Closed on 31 Dec. Open from 7 pm on 1 Jan.', wt='Wi-Fi', wb='Copy password', wq='Scan the Wi-Fi code', agb='Terms', im='Legal notice (German)', da='Privacy (German)', dreh='Rotate',
        al=['Sofa and armchairs under the glowing Paris skyline','Orange velvet armchairs with blue floor light',"The entrance at night with the glowing Mon'Ami sign"]))[la]
    agb = ['Laut Gesetz gilt folgendes: Siegelbruch, § 25 Abs. 1 Satz 1 TabStG. Die Kleinverpackungen dürfen nicht geöffnet und das Steuerzeichen darf nicht beschädigt werden.','Ausnahmen: Packungen, die nicht Feinschnitt oder Zigaretten enthalten, dürfen zur Kontrolle bzw. zur Verteilung kostenloser Proben geöffnet werden.','§ 25 Abs. 1 Satz TabStG: (5) Rauchtabak ist Feinschnitt, wenn mehr als 25 Prozent des Gewichts der Tabakteile weniger als 1,5 Millimeter lang oder breit.','Mit dem Betreten des Lokals und dem Bestellen einer Shisha erklären Sie sich einverstanden.'] if not en else ['According to the law, the following applies: Breach of seal, § 25 para. 1 sentence 1 TabStG. The small packages must not be opened and the tax mark must not be damaged.','Exceptions: Packs that do not contain fine cut or cigarettes may be opened for inspection or distribution of free samples.','§ 25 (1) TabStG: (5) Smoking tobacco is fine cut if more than 25 percent of the weight of the tobacco parts is less than 1.5 millimetres long or wide.','By entering the premises and ordering a shisha you agree.']
    ld = json.dumps({'@context':'https://schema.org','@type':'BarOrPub','name':"Mon'Ami",'url':'https://monami-gt.de/','image':'https://monami-gt.de/img/share.jpg','address':{'@type':'PostalAddress','streetAddress':'Eickhoffstraße 46','postalCode':'33330','addressLocality':'Gütersloh','addressCountry':'DE'},'openingHoursSpecification':[{'@type':'OpeningHoursSpecification','dayOfWeek':['Sunday','Monday','Tuesday','Wednesday','Thursday'],'opens':'18:00','closes':'01:00'},{'@type':'OpeningHoursSpecification','dayOfWeek':['Friday','Saturday'],'opens':'18:00','closes':'03:00'}],'telephone':'+4916092948951','sameAs':[u for _, _, u in KANAELE]}, ensure_ascii=False)
    kanaele = ''.join(f'<a href="{u}" target="_blank" rel="noopener"><b>{n}</b><span>{h}</span></a>' for n, h, u in KANAELE); fuss = ''.join(f'<a href="{u}" target="_blank" rel="noopener">{n}</a>' for n, _, u in KANAELE)
    karte_url = 'https://www.google.com/maps/dir/?api=1&amp;destination=Mon%27Ami%2C+Eickhoffstra%C3%9Fe+46%2C+33330+G%C3%BCtersloh'
    hp = {k['id']: k.get('happy') for k in KARTE}; zeilen = lambda z: '<dl class="zeilen">' + ''.join(f'<div><dt>{e(a)}</dt><dd>{p(b)}</dd></div>' for a, b in z) + '</dl>'
    return f"""<!doctype html>
<html lang="{la}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(T['titel'])}</title>
<meta name="description" content="{e(T['besch'])}">
<link rel="canonical" href="https://monami-gt.de/{'index_en.html' if en else ''}">
<link rel="alternate" hreflang="de" href="https://monami-gt.de/"><link rel="alternate" hreflang="en" href="https://monami-gt.de/index_en.html">
<meta property="og:title" content="{e(T['titel'])}"><meta property="og:description" content="{e(T['besch'])}"><meta property="og:image" content="https://monami-gt.de/img/share.jpg"><meta property="og:type" content="website">
<meta name="theme-color" content="#0a0c0e">
<link rel="icon" href="img/icon.png"><link rel="apple-touch-icon" href="img/icon.png">
<link rel="preload" href="img/bodoni.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="img/jost.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="stil.css?{V}">
<script>try{{if(document.createElement('canvas').getContext('webgl2'))document.documentElement.classList.add('plan')}}catch(e){{}}</script>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="sprung" href="#karte">{T['zu']}</a>
<div class="poster" aria-hidden="true"></div>
<canvas id="welt" aria-hidden="true"></canvas>
<header class="kopf"><a class="marke" href="#start" aria-label="Mon'Ami"><img src="img/logo.webp" width="900" height="461" alt=""></a><nav aria-label="{'Main' if en else 'Hauptmenü'}"><a href="#karte">{T['nk']}</a><a href="#besuch">{T['nb']}</a><a href="{T['spz']}" hreflang="{'de' if en else 'en'}" lang="{'de' if en else 'en'}" aria-label="{T['spw']}">{T['sp']}</a></nav></header>
<main>
<section class="film" id="start"><div class="film-fest">
<div class="szene erste" data-von="-1,.09"><img class="logo" src="img/logo.webp" width="900" height="461" alt="Mon'Ami Hookah Lounge Bar" fetchpriority="high"><h1>{T['h1']}</h1><p class="offen" id="offen">{T['b']+': '+T['z2']}</p><div class="knoepfe"><a class="knopf" href="#karte">{T['k']}</a><a class="knopf still" href="{karte_url}" target="_blank" rel="noopener">{T['r']}</a></div></div>
<div class="szene" data-von=".25,.43"><p class="gross">{T['s1']}</p>{zeilen(T['s1z'])}</div>
<div class="szene" data-von=".56,.69"><p class="gross">{T['s2']}</p><p class="satz">{T['s2t']}</p><p class="zahl">{p('8,00')}</p></div>
<div class="szene" data-von=".76,.89"><p class="gross">{T['s3']}</p>{zeilen(T['s3z'])}<div class="happy"><p><b>{T['hht']}</b> <span id="happy-jetzt" hidden>{T['hj']}</span><br>{T['hhz']}</p>{zeilen([(T['s3z'][0][0], hp['cocktails']), (T['s3z'][1][0], hp['alkoholfrei'])])}</div></div>
<div class="rein" aria-hidden="true"><span>{T['rein']}</span></div>
<div class="blende"></div>
</div></section>
<div class="karte" id="karte">{''.join(map(gruppe, KARTE))}<p class="mwst">{T['kp']}</p></div>
<section class="raum"><div class="raum-fest"><h2 class="riesig" style="--n:9">{T['lt']}</h2><div class="ring">{''.join(f'<img src="img/{b}.webp" width="{w}" height="{h}" loading="lazy" alt="{e(a)}">' for b, w, h, a in (('skyline',810,1080,T['al'][0]),('sessel',810,825,T['al'][1]),('aussen',645,862,T['al'][2])))}</div></div></section>
<section class="sport"><div class="ding" data-ding="ball" aria-hidden="true"></div><div><h2 class="riesig" style="--n:8">{T['st']}</h2><dl class="zeilen"><div><dt>{T['cl']}</dt><dd>{T['c1']}</dd></div><div><dt>{T['bl']}</dt><dd>{T['c2']}</dd></div></dl></div></section>
<section class="stimme" id="bewerten"><div class="ding" data-ding="sterne" aria-hidden="true"></div><h2 class="riesig" style="--n:{len(T['bt'])}">{T['bt']}</h2><p class="satz">{T['bs']}</p><a class="knopf" href="{BEWERTEN}" target="_blank" rel="noopener">{T['bk']}</a><nav class="kanaele" aria-label="{T['fo']}">{kanaele}</nav></section>
<section class="besuch" id="besuch"><div class="innen"><h2 class="riesig" style="--n:5">{T['oz']}</h2><div class="besuch-raster"><div><dl class="zeilen"><div><dt>{T['a']}</dt><dd>{T['z1']}</dd></div><div><dt>{T['b']}</dt><dd>{T['z2']}</dd></div></dl><p class="hinweis" id="feiertag" hidden>{T['fe']}</p></div>
<div><address>Mon'Ami<br>Eickhoffstraße 46<br>33330 Gütersloh</address><div class="knoepfe"><a class="knopf" href="{karte_url}" target="_blank" rel="noopener">{T['r']}</a><a class="knopf still" href="tel:+4916092948951">{T['an']}</a><a class="knopf still" href="{BEWERTEN}" target="_blank" rel="noopener">{T['bb']}</a></div></div>
<div class="wlan" id="wlan"><div role="img" aria-label="{T['wq']}">{qr}</div><div><b>{T['wt']}</b><br>{WLAN}<br><span class="wort">{WORT}</span><br><button type="button" id="wlan-kopie" data-wort="{WORT}">{T['wb']}</button></div></div></div></div></section>
</main>
<nav class="dock" aria-label="{'Menu sections' if en else 'Bereiche der Karte'}"><div class="dock-bahn">{''.join(map(haus, KARTE))}</div></nav>
<footer><div class="innen"><details><summary>{T['agb']}</summary>{''.join(f'<p>{e(x)}</p>' for x in agb)}</details><nav aria-label="{'Legal' if en else 'Rechtliches'}">{fuss}<a href="impressum.html">{T['im']}</a><a href="datenschutz.html">{T['da']}</a></nav></div></footer>
<script src="skript.js?{V}" defer></script>
<script type="module">if(document.documentElement.classList.contains('plan'))import('./szene.min.js?{V}').catch(()=>document.documentElement.classList.remove('plan'))</script>
</body>
</html>
"""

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

# 3D-Szene bündeln: npm i three lenis esbuild in NODE
NODE = Path('/tmp/v')
[shutil.copy(H/f, NODE/f) for f in ('szene.js','modelle.js')]; subprocess.run(['npx','esbuild','szene.js','--bundle','--minify','--format=esm','--target=es2020','--legal-comments=eof',f'--outfile={H}/szene.min.js','--log-level=warning'], cwd=NODE, check=True)
V = hashlib.md5(b''.join((H/f).read_bytes() for f in ('stil.css','skript.js','szene.min.js'))).hexdigest()[:8]
def baue(out, host):
    out = Path(out); shutil.rmtree(out, ignore_errors=True); shutil.copytree(H/'img', out/'img')
    for f in ('stil.css', 'skript.js', 'szene.min.js'): shutil.copy(H/f, out/f)
    w = lambda n, s: (out/n).write_text(s, encoding='utf-8')
    w('index.html', seite('de', host)); w('index_en.html', seite('en', host)); w('impressum.html', text('Impressum', impressum())); w('datenschutz.html', text('Datenschutz\u00aderklärung', datenschutz(host)))
    w('bewerten.html', weiter(BEWERTEN).replace('Weiter zur Karte', 'Weiter zu Google'))
    for alt, neu in KURZLINK.items(): w(f'{alt}.html', weiter(f'index.html#{neu}')); w(f'{alt}_en.html', weiter(f'index_en.html#{neu}'))
baue(H.parent/'website', 'github')
baue('/home/claude/MonAmi-Website', 'strato')
with zipfile.ZipFile('/home/claude/MonAmi-Website.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(Path('/home/claude/MonAmi-Website').rglob('*')):
        if f.is_file(): z.write(f, f.relative_to('/home/claude/MonAmi-Website'))
print('gebaut', V, sum(len(k['items']) + len(k.get('extra', [])) for k in KARTE), 'Artikel')
