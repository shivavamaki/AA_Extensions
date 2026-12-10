# Vaccine Schedule (`vaccine/`)

The standalone Vaccine Schedule and the ArcusAir dispense tooltip share vaccine course data and date calculation for interval-based schedules.

## Files
| File | Role |
|---|---|
| `index.html` | Page shell + UI |
| `app.js` | Standalone schedule and Thai children's reference tables |
| `schedule-data.js` | Vaccine courses, routes, and dose offsets |
| `schedule-dates.js` | Bangkok Day 0, calendar-month arithmetic, and Thai/English dates |
| `dispense-vaccine-reference.js` | ArcusAir item codes, applicable courses, recommended ages, and vaccine notes |
| `content-dispense-vaccine.js` / `dispense-vaccine.css` | Dispense workbench tooltip |

## Notes
- The tooltip runs in the Chrome extension content script on the workstation. The pharmacy server catalog at `/api/medication-db` is used to verify item codes during maintenance. Matching, rendering, and schedule calculation use the extension's bundled data.
- On `#!/pharmacy/dispenseworkbench/pharmacy/dispense`, the tooltip matches the order item's code and shows the ordered route.
- Products tagged `isAge` show recommended vaccination ages and a vaccine note for follow-up. These products can use an age reference without a calendar course.
- Interval-based products use the ordered route to narrow the course choices. The selected course supplies the intervals for read-only dates calculated from editable Day 0.
- The pediatric reference ages come from the [Thai national schedule](https://ddc.moph.go.th/uploads/publish/1763420260107121721.pdf), including the [separate PCV guidance](https://ddc.moph.go.th/odpc11/news.php?deptcode=odpc11&news=61342&news_views=1489). The rabies course selector includes the existing Essen and TRC schedules and the [NVI PrEP and eligible two-visit booster intervals](https://vims.nvi.go.th/VIMSFile/Factsheet/2568-02-rabies-vaccine.pdf).
