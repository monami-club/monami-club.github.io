begin;
delete from public.menu_items;
delete from public.menu_categories;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Shisha','💨','',0,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Doppel Apfel','Apfel und Anis','','17,00 €',0,true),
('Traube Minze','Traube und Minze','','17,00 €',1,true),
('Love 66','Honigmelone, Maracuja, Beeren und Minze','','17,00 €',2,true),
('Cold Peach','Pfirsich mit kühler Minze','','17,00 €',3,true),
('Fruit Squad','Wassermelone, schwarze Johannisbeere und Limette','','17,00 €',4,true),
('Hamburg','Waldbeeren-Mix: Blaubeere, Brombeere, Himbeere, Erdbeere, Johannisbeere, kühl','','17,00 €',5,true),
('Water Fresh','Wassermelone, kühl','','17,00 €',6,true),
('Blue','Blaubeere, kühl','','17,00 €',7,true),
('Lemon Fresh','Zitrone, kühl','','17,00 €',8,true),
('Candy Breeze','Eisbonbon','','17,00 €',9,true),
('Blue Rasp','Blaubeere und Himbeere','','17,00 €',10,true),
('Da Bomb','Zitronenkuchen mit Amaretto','','17,00 €',11,true),
('Orange Minze','Orange und Minze','','17,00 €',12,true),
('Mischpfeife','Zwei Sorten in einem Kopf, zum Beispiel Love und Vanille','','19,00 €',13,true),
('Mon''Ami Spezial','','','21,00 €',14,true),
('Shisha Update','Wir füllen deine Shisha wieder auf','','8,00 €',15,true),
('Mit Alufolie','Aufpreis','','+ 1,00 €',16,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Cocktails','🍸','Happy Hour: freitags 20 bis 22 Uhr für 7,50 €',1,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Golden Glow','Orangen, Limetten, Rum, Minze','','8,50 €',0,true),
('Caipirinha','Cachaça, Limetten, brauner Rohrzucker','','8,50 €',1,true),
('Piña Colada','Rum, Ananassaft, Sahne, Cream of Coconut','','8,50 €',2,true),
('Swimming Pool','Vodka, Blue Curaçao, Ananassaft, Sahne, Coconut','','8,50 €',3,true),
('Sex on the Beach','Pfirsichlikör, Vodka, Orangensaft, Ananassaft','','8,50 €',4,true),
('Tequila Sunrise','Tequila, Zitronensaft, Orangensaft, Grenadine','','8,50 €',5,true),
('Mojito','Rum, Sodawasser, Limetten, Minzblätter, weißer Rohrzucker','','8,50 €',6,true),
('Mojito Razz','Bacardi Razz, Limetten, Minzblätter, weißer Rohrzucker, Himbeeren, Lime Juice, Sodawasser','','8,50 €',7,true),
('Cuba Libre','Vodka, Lime Juice, Cola, Limetten','','8,50 €',8,true),
('Long Island Iced Tea','Rum, Vodka, Tequila, Gin, Orangensaft, Zitronensaft, Cola','','9,50 €',9,true),
('Mon''Ami Cocktail','Lass dich von uns überraschen','','9,80 €',10,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Alkoholfrei','🍹','Happy Hour: freitags 20 bis 22 Uhr für 5,50 €',2,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Lollipop','Kokossirup, Erdbeersirup, Ananassaft, Orangensaft, Sahne','','7,50 €',0,true),
('Ipanema','Ginger Ale, Maracujasaft, Limetten, brauner Rohrzucker','','7,50 €',1,true),
('Solero','Maracujasaft, Orangensaft, Zitronensaft, Sahne, Vanillesirup','','7,50 €',2,true),
('Virgin Colada','Sahne, Kokosmilch, Ananassaft','','7,50 €',3,true),
('Fruit Punch','Orangensaft, Zitronensaft, Ananassaft, Grenadine','','7,50 €',4,true),
('Watermelon Temptation','Lime Juice, Wassermelonensirup, Erdbeersirup, Orangensaft, Maracujasaft, Ananassaft','','7,50 €',5,true),
('Tropical Rain','Maracujasaft, Lime Juice, Limetten, Rohrzucker','','7,50 €',6,true),
('Wake Up','Energy, Limette, Zitrone und Orange gepresst, Rohrzucker','','7,50 €',7,true),
('Ton Berry','Tonic Water, frische Himbeeren, Limetten, brauner Rohrzucker','','7,50 €',8,true),
('Coconut Kiss','Ananassaft, Sahne, Kokossirup, Kirschsaft','','7,50 €',9,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Shakes','🥛','',3,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Raffaello','','0,5 l','8,50 €',0,true),
('Kinder Bueno','','0,5 l','8,50 €',1,true),
('Oreo','','0,5 l','8,50 €',2,true),
('Kinder Country','','0,5 l','8,50 €',3,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Limonaden','🍋','',4,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Mango-Maracuja','','0,5 l','6,00 €',0,true),
('Himbeer-Minze','','0,5 l','6,00 €',1,true),
('Waldmeister-Limette','','0,5 l','6,00 €',2,true),
('Erdbeere-Minze','','0,5 l','6,00 €',3,true),
('Kirsche-Zitrone','','0,5 l','6,00 €',4,true),
('Wassermelone-Limette','','0,5 l','6,00 €',5,true),
('Maracuja-Wassermelone','','0,5 l','6,00 €',6,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Softdrinks','🥤','Cola, Fanta und Sprite auch als 0,4 l für 2 € mehr',5,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Wasser still','','0,25 l','2,80 €',0,true),
('Mineralwasser','','0,25 l','2,80 €',1,true),
('Coca-Cola','','0,2 l','3,50 €',2,true),
('Coca-Cola Zero','','0,2 l','3,50 €',3,true),
('Sprite','','0,2 l','3,50 €',4,true),
('Fanta Orange','','0,2 l','3,50 €',5,true),
('Mezzo Mix','','0,2 l','3,50 €',6,true),
('Ginger Ale','','0,2 l','3,50 €',7,true),
('Bitter Lemon','','0,2 l','3,50 €',8,true),
('Russian Wildberry','','0,2 l','3,50 €',9,true),
('Trade Island Iced Tea','','0,33 l','4,00 €',10,true),
('Multivitamin','','0,33 l','4,00 €',11,true),
('Red Bull','','0,25 l','4,00 €',12,true),
('Red Bull Flavours','Verschiedene Sorten','0,25 l','4,50 €',13,true),
('28 Black','','0,25 l','4,00 €',14,true),
('Moloko','','0,25 l','4,50 €',15,true),
('Moloko Spezial','','0,25 l','5,50 €',16,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Säfte','🧃','Auch als 0,4 l für 2 € mehr',6,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Maracujasaft','','0,2 l','3,50 €',0,true),
('Ananassaft','','0,2 l','3,50 €',1,true),
('Orangensaft','','0,2 l','3,50 €',2,true),
('Kirschsaft','','0,2 l','3,50 €',3,true),
('Bananensaft','','0,2 l','3,50 €',4,true),
('KiBa','','0,2 l','3,50 €',5,true),
('Cranberrysaft','','0,2 l','3,50 €',6,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Heißes','☕','',7,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Espresso','','','2,50 €',0,true),
('Kaffee','','','2,50 €',1,true),
('Cappuccino','','','3,00 €',2,true),
('Milchkaffee','','','3,00 €',3,true),
('Latte Macchiato','','','3,50 €',4,true),
('Frischer Minztee','','','4,50 €',5,true),
('Tee','Verschiedene Sorten','','2,50 €',6,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Bier & Wein','🍺','',8,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Krombacher Pils','','0,33 l','3,50 €',0,true),
('Beck''s','','0,33 l','3,50 €',1,true),
('Heineken','','0,25 l','3,50 €',2,true),
('Salitos Tequila','','0,33 l','4,00 €',3,true),
('Erdinger Weizen','','0,33 l','4,00 €',4,true),
('Erdinger Bananenweizen','','0,33 l','4,50 €',5,true),
('Corona','','0,33 l','4,00 €',6,true),
('Weißwein','','0,2 l','4,50 €',7,true),
('Weißwein, Flasche','','0,7 l','18,00 €',8,true),
('Rosé, Flasche','','0,7 l','18,00 €',9,true),
('Hugo','','0,2 l','4,20 €',10,true),
('Prosecco','','0,2 l','4,20 €',11,true),
('Aperol Spritz','','0,2 l','4,50 €',12,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Longdrinks','🥃','',9,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Jack Daniel''s','','','6,50 € / 80,00 €',0,true),
('Jack Daniel''s Single Barrel','','Flasche','100,00 €',1,true),
('Jack Daniel''s Gentleman Jack','','Flasche','90,00 €',2,true),
('Ballantine''s','','','6,50 € / 60,00 €',3,true),
('Jim Beam','','','6,50 € / 60,00 €',4,true),
('Chivas','','4 cl','8,50 €',5,true),
('Absolut Vodka','','','6,50 € / 70,00 €',6,true),
('Jägermeister','','','6,50 € / 60,00 €',7,true),
('Three Sixty','','','6,50 € / 65,00 €',8,true),
('Grey Goose Vodka','','','8,50 € / 100,00 €',9,true),
('Belvedere','','','8,50 € / 95,00 €',10,true),
('Raki','','','5,00 € / 50,00 €',11,true),
('Bacardi','','4 cl','6,50 €',12,true),
('Bacardi Razz','','4 cl','6,50 €',13,true),
('Havana','','4 cl','6,50 €',14,true),
('Likör 43','','4 cl','6,50 €',15,true),
('Malibu','','4 cl','6,50 €',16,true),
('Dos Mas','','4 cl','6,50 €',17,true),
('Gin','','4 cl','6,50 €',18,true),
('Lillet','','','6,50 € / 65,00 €',19,true),
('Moët','','Flasche','105,00 €',20,true),
('Moët Ice Impérial','','Flasche','130,00 €',21,true),
('Moët Rosé','','Flasche','130,00 €',22,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Shots','🔥','',10,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Sambuca','','','3,00 €',0,true),
('Jack Daniel''s','','','3,00 €',1,true),
('Ballantine''s','','','3,00 €',2,true),
('Jägermeister','','','3,00 €',3,true),
('Bacardi','','','3,00 €',4,true),
('Grashüpfer','','','3,00 €',5,true),
('Vodka','','','3,00 €',6,true),
('Jim Beam','','','3,00 €',7,true),
('Tequila','','','3,00 €',8,true),
('Dos Mas','','','3,00 €',9,true),
('Baileys','','','3,00 €',10,true),
('Ramazzotti','','','3,00 €',11,true)) v;
with c as (insert into public.menu_categories(title,emoji,note,sort,active) values ('Snacks','🍿','',11,true) returning id)
insert into public.menu_items(category_id,name,description,size,price,sort,active) select c.id,v.* from c,(values
('Wassermelonenkerne','','','3,00 €',0,true),
('Sonnenblumenkerne','','','3,00 €',1,true),
('Nachos','Mit einem Dip','','4,50 €',2,true),
('Nic Nac''s','','','3,50 €',3,true),
('Salzstangen','','','2,00 €',4,true),
('Schokonüsse','','','3,50 €',5,true),
('Snackschale','','','5,00 €',6,true),
('Haribo-Mix','','','4,00 €',7,true),
('Toast mit Käse','2 Stück','','4,00 €',8,true),
('Toast mit Sucuk','2 Stück','','5,00 €',9,true),
('Toast mit Putenbrust','2 Stück','','4,50 €',10,true),
('Kalte Platte','Nur auf Anfrage','','10,00 €',11,true)) v;
update public.settings set value='So–Do 18 bis 1 · Fr–Sa 18 bis 3' where key='hours';
insert into public.settings(key,value) values ('phone','+49 160 92948951'),('google_review_url','https://search.google.com/local/writereview?placeid=ChIJ7QFPGpQlukcR0YKhEkvZakw') on conflict (key) do update set value=excluded.value;
update public.events set description='Cocktails 7,50 €, alkoholfrei 5,50 €', when_text='Freitags 20 bis 22 Uhr' where title='Happy Hour';
update public.events set title='Fußball live', description='Champions League ab 18:45, Bundesliga ab 15:00 Uhr', when_text='An Spieltagen' where title='Live-Sport in HD';
update public.events set description='Komm mit drei Freunden vorbei und hol dir 40 Punkte' where title='Wochen-Challenge';
commit;
update public.point_rules set description='Zeig an der Theke deine Clubkarte, das Team bestätigt den Besuch' where key='visit';
update public.point_rules set description='Poste eine Story aus dem Mon''Ami und markiere @monamiguetersloh' where key='story';
update public.point_rules set description='Eine Woche vor oder nach deinem Geburtstag beim Team abholen' where key='birthday';
update public.point_rules set description='Komm in einer Woche mit mindestens drei Freunden' where key='challenge';
update public.point_rules set description='Dein Freund meldet sich mit deinem Code an und kommt vorbei' where key='referral';
update public.settings set value='Neu im Club: Einmal pro Woche hast du einen freien Dreh am Glücksrad.' where key='announcement' and value like 'Willkommen im Mon%';

-- Keine Punkte für Google-Bewertungen: Google verbietet belohnte Bewertungen. Der Button unter Öffnungszeiten bleibt.
update public.point_rules set active = false where key = 'review';
