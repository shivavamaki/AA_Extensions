# BKN Pharmacy Alert Center — user manual

23 December 2026 · BKN Pharmacy Department

## Send a manual LINE alert

1. Open **BKN Pharmacy Portal → Workspace → Super User Tools → Alert Center** or [open Alert Center](http://10.134.110.81:8765/pharmacy-alerts) at a hospital workstation.
2. Sign in using an editor, admin or super admin pharmacy account.
3. Check **Monthly free quota** at the top of the page. The large number shows the remaining recipient messages. The other numbers show group size and approximate full-group sends remaining.
4. Select the priority, then enter your own message in **Your message** (up to 1,000 characters).
5. Keep patient-identifying details in the hospital system. The message will be visible to every member of the linked LINE group.
6. Click **Send to LINE group** once. Check **Sent alerts** for the delivery result and acknowledgement.

## Receive and acknowledge

- Enable LINE and group notifications on your phone. LINE can notify you on mobile data even with the app closed, subject to device settings and connectivity.
- When a BKN Pharmacy Alert arrives, read it and tap **รับทราบ** (Acknowledge). Then complete the task in the relevant hospital system.
- A group acknowledgement confirms that a member has seen the reminder. Use the established on-call phone procedure for urgent unanswered alerts.
- To contact the bot, use LINE's `@` mention picker and select **BKN Pharmacy Alert**. The bot replies only to an explicit mention in its linked group.

### สำหรับเภสัชกร

1. เปิดการแจ้งเตือนของกลุ่ม LINE ที่มี BKN Pharmacy Alert
2. อ่านข้อความและกด **รับทราบ** เมื่อได้รับการแจ้งเตือน
3. ดำเนินงานในระบบโรงพยาบาลตามข้อความที่ได้รับ สำหรับงานเร่งด่วนที่ไม่มีผู้รับทราบให้ติดต่อเภสัชกรเวรทางโทรศัพท์

## Free monthly allowance

The free plan supports 300 recipient messages per month. A LINE group with 25 recipients normally uses 25 messages per send, giving approximately 12 group alerts per month. The live quota is checked before delivery and displayed on the dashboard. The December 2026 pilot test used 25 messages, leaving 275 recipient messages (approximately 11 group alerts) at the time of the test. The current dashboard balance takes precedence.

## Delivery history

| Status | Meaning |
| --- | --- |
| Queued | The alert is saved and waiting for delivery. |
| LINE accepted | LINE accepted the request. |
| Acknowledged | A group member tapped the acknowledgement button. |
| Monthly quota exhausted | There is insufficient allowance for the group. |
| Failed / expired / unconfirmed | Delivery could not be confirmed; follow up as appropriate. |

An administrator can send a LINE test from the same page. The test consumes the normal group quota. The previous mobile web receiver and automatic IV LINE routing were retired. Alerts are sent manually by operators; the IV Worklist's existing clinical order-change review remains in the worklist.

[Technical setup](pharmacy-alerts.md)
