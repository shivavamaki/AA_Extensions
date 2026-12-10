# Vaccine Schedule (`vaccine/`)

The standalone Vaccine Schedule and the ArcusAir dispense tooltip share the same reference vaccine courses and date calculation.

## Files
| File | Role |
|---|---|
| `index.html` | Page shell + UI |
| `app.js` | Standalone schedule and Thai children's reference tables |
| `schedule-data.js` | Vaccine courses, routes, and dose offsets |
| `schedule-dates.js` | Bangkok Day 0, calendar-month arithmetic, and Thai/English dates |
| `dispense-vaccine-reference.js` | ArcusAir item codes, applicable courses, and reference age notes |
| `content-dispense-vaccine.js` / `dispense-vaccine.css` | Dispense workbench tooltip |

## Notes
- On `#!/pharmacy/dispenseworkbench/pharmacy/dispense`, the tooltip matches the order item's code and uses the ordered route to narrow route-specific choices. When several courses apply to a product, the pharmacist chooses a reference course.
- The selected course supplies the dose intervals. Both views calculate read-only reference dates from editable Day 0 and use calendar months.
- The pediatric reference ages come from the [Thai national schedule](https://ddc.moph.go.th/uploads/publish/1763420260107121721.pdf), including the [separate PCV guidance](https://ddc.moph.go.th/odpc11/news.php?deptcode=odpc11&news=61342&news_views=1489). The rabies course selector includes the existing Essen and TRC schedules and the [NVI PrEP and eligible two-visit booster intervals](https://vims.nvi.go.th/VIMSFile/Factsheet/2568-02-rabies-vaccine.pdf).
