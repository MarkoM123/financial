# Kapital 1.0

Početne vrednosti su izmišljeni primeri. Zameni ih svojim iznosima pre poređenja.

Lokalni kalkulator za poređenje stambenih kredita, zakupa, izdavanja i ulaganja. Interfejs je na srpskom jeziku. Potreban je Python 3.10 ili noviji i savremeni pregledač. Nema dodatnih paketa.

## Pokretanje

Raspakuj ceo ZIP. Na Windowsu dvaput klikni na Pokreni.bat. Na macOS-u i Linuxu u direktorijumu projekta pokreni `python3 app.py`. Ako se pregledač ne otvori, kopiraj adresu iz terminala. Za završetak pritisni Ctrl+C u terminalu.

Server sluša samo na 127.0.0.1. Računanje radi bez interneta. Plan čuvaj kao JSON i ponovo ga učitaj za nastavak. Izvezi tabele u CSV za analizu. Datoteke sa ličnim podacima čuvaj van repozitorijuma.

## Kako koristiti rezultate

1. Unesi vrednosti stanova, raspoloživu štednju, mesečni budžet, prihode od izdavanja i izdatke za zakup. Budžet predstavlja novac raspoloživ za stanovanje i ulaganje posle redovnih ostalih troškova.
2. U naprednim parametrima proveri inflaciju, rast cena i kirija, prazne mesece, poreze, provizije, rezervu i maksimalni odnos kredita i vrednosti stana.
3. Uporedi osam strategija. Proveri i da li možeš finansirati učešće i mesečne obaveze. Pregledaj plan otplate i stresne scenarije.
4. Promeni instrument ulaganja između američkih ili globalnih akcija, obveznica, zlata, depozita i mešovitog portfolija.

Simulacija koristi mesečne tokove u EUR i anuitetski kredit. Neto imovina uključuje nekretnine i finansijsku imovinu umanjene za dug. Realne vrednosti uzimaju u obzir inflaciju. Stope prinosa su pretpostavke. Poreski model je pojednostavljen i ne zamenjuje obračun stvarnih obaveza.

Istorija sadrži godišnje prinose u USD za S&P 500 od 2006. do 2025. i za ACWI, AGG i IAU od 2021. do 2025. Izvori su povezani u interfejsu. Podaci su ugrađeni u model.py, bez automatskog ažuriranja. Rezultat investitora u EUR zavisi i od kursa. Istorijski prinosi ne garantuju buduće rezultate.

## Provera

Pokreni `python -m unittest -v` iz korena projekta. Za pokretanje bez otvaranja pregledača koristi `python app.py --no-browser`.
