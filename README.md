# Kapital 2.0

Lokalni simulator ulaganja sa grafikonima na srpskom. Potrebni su Python 3.10+ i pregledač. Nema dodatnih Python paketa, naloga ili API ključeva.

```sh
git clone https://github.com/MarkoM123/financial.git
cd financial
python app.py
```

Na Windowsu možeš da koristiš i Pokreni.bat. Na Linuxu ili macOS-u koristi python3 ako je potrebno. Aplikacija otvara lokalnu adresu na 127.0.0.1. Za ručno otvaranje koristi `python app.py --no-browser`. Zaustavi server sa Ctrl+C.

## Prvi eksperiment

1. Otvori **Portfolio**, pomeri klizače za početni ulog, mesečnu uplatu i broj godina. Pod Parametri na telefonu su iste kontrole.
2. Izaberi **Sirovine** ili napravi svoju raspodelu. Udeo 2 prema 1 znači dve trećine prema jednoj trećini. Kolona % god. određuje pretpostavljeni prinos. Izbor **Poredi instrumente** poredi ceo portfolio sa ulaganjem istog novca u svaki izabrani instrument zasebno.
3. Otvori **Istorija** i uporedi vrednosti, indeks od 100 i pad od prethodnog maksimuma. Klikni na legendu da sakriješ liniju. Izaberi period 2021–2025 za sve dostupne serije.
4. U **Stres testu** podesi vreme, trajanje i iznos svakog događaja. Za kratak period koristi **Rasporedi šokove unutar perioda**. Prati promene rezerve, ulaganja i manjka na zasebnim prikazima.
5. Pod **Nekretnine** menjaj učešće, kredit, kiriju, prazne mesece i troškove. **Stanovanje** otvara prethodni kalkulator sa posebnim parametrima i uvozom starih planova.

Sačuvaj plan kao JSON. Izvoz CSV sadrži sve serije iz izabranog prikaza, uključujući skrivene linije. Planovi ostaju na računaru. Izbegavaj deljenje fajlova sa ličnim iznosima.

## Podaci i ograničenja

Projekcije u EUR koriste stalne ilustrativne stope, mesečno vraćanje ciljnih udela i naknadu na ceo portfolio. Uplate stižu na kraju meseca. Rezerva je odvojena i pojavljuje se u stres testu. Pad je jednokratan i jednako pogađa sve osim depozita i rezerve. Gubitak posla zaustavlja uplate i dodaje mesečni manjak. Troškovi se pokrivaju iz rezerve pa prodajom ulaganja. Nepokriveni iznos se vodi bez kamate i pokriva iz narednih uplata.

Istorija koristi godišnje podatke u USD bez konverzije. Isti brojevi za ulog i uplate tumače se kao dolari. Zbir uplata se knjiži krajem godine. Portfolio se vraća na zadate udele jednom godišnje. Ako podaci za izabrani instrument nedostaju, izostavlja se kriva portfolija. Padovi unutar godine nisu vidljivi.

| Period | Izvori |
|---|---|
| 2006–2025 | [S&P 500 sa dividendama](https://www.slickcharts.com/sp500/returns/details), [WTI decembarski prosek](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RWTC&f=M), [Case-Shiller SAD za decembar](https://fred.stlouisfed.org/series/CSUSHPINSA) |
| 2021–2025 | iShares NAV prinosi za ACWI, EEM, AGG, IAU, SLV i IYR. Linkovi su u tabeli rezultata i engine.py. |

Istorijski podaci su ugrađeni bez automatskog ažuriranja. WTI i indeks kuća mere promenu cene. Ne uključuju fjučerse, skladištenje ili kiriju. Depozit i sopstveni instrument imaju samo projekcije.

Kupovina za izdavanje koristi zaseban početni kapital (učešće i troškovi kupovine), fiksnu kiriju i anuitetski kredit. Višak se reinvestira. Alternativni portfolio prima isti početni kapital i iznose mesečnih doplata za nekretninu. Završni iznos posle prodaje odbija zadati trošak prodaje. Novi simulator ne obračunava porez na kapitalnu dobit.

## Razvoj

Pokreni `python -m unittest -v` iz korena projekta. Obračun je u engine.py, HTTP server u app.py, interfejs u web/lab.html i web/lab.js. Modul za stanovanje ostaje u model.py i web/ui.js.
