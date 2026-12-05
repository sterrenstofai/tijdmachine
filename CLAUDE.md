# CLAUDE.md: werken aan de Tijdmachine-site

Dit is de code van **tijdmachine.netlify.app**, de site van Tijdmachine, de engineering-hub van Moonrocks. Schrijf in het Nederlands, ook in commitberichten.

## Hoe wijzigingen live komen

- Netlify (project `tijdmachine`) is gekoppeld aan de branch `main` van deze repository.
- Werk altijd op een **eigen branch** en open een **pull request**. Netlify maakt per pull request een deploy preview: een eigen link met de wijziging.
- Pas na akkoord van een mens wordt er gemerged naar `main`. Dan staat het binnen een minuut live.
- **Nooit rechtstreeks naar `main` pushen.** Upload ook niet los naar Netlify; dan loopt de site uit de pas met deze repository.

## Vaste gegevens

- Contactadres op alle pagina's: **welcome@hellolun.com**.
- Moonrocks: **https://wearemoonrocks.com/**.
- Lun is een **abonnement** per medewerker per maand (excl. btw, indicatief): €15 (5 tot 10 mensen), €12 (11 tot 25), €10 (26 tot 50), meer dan 50 op aanvraag. Minimaal 5 medewerkers, maandelijks opzegbaar. Implementatie eenmalig, vaste prijs vooraf, vanaf €2.500 (gemiddeld ongeveer €3.600). Maatwerk en online AI-gebruik apart. Wie stopt, exporteert alle data in één leesbaar bestand.
- Geen "licentie voor altijd", "eeuwigdurend" of "de software is van jou".

## Mappen

| Pad | Wat |
|---|---|
| `public/` | De gepubliceerde site: 14 pagina's plus `/bedankt/` (waar het contactformulier naartoe stuurt). Statische HTML, geen build. |
| `public/assets/` | Stijl, scripts, foto's, lettertype en merkbestanden |
| `public/_headers` | Beveiligingsheaders voor alle pagina's |
| `netlify.toml` | Publiceert `public/` zonder build-stap |

## Gouden regels

1. **Verzin geen feiten.** Geen klanten, cijfers, namen of citaten die niet al op de site of in de opdracht staan.
2. **Navigatie en footer** staan in elk HTML-bestand. Pas je een link aan, doe dat dan in alle pagina's.
3. Teksten staan soms dubbel: zichtbaar in de pagina én in de JSON-LD of meta-tags in de `<head>`. Pas beide aan.
4. Het contactformulier gebruikt Netlify Forms (`name="contact"`, actie `/bedankt/`). Laat dat intact.
5. Geen geheimen in de repository.
