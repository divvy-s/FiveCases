import { comment, thread } from '../threads';
import type { Scenario } from './scenarios';

export const development: readonly Scenario[] = [
  {
    id: 'dev-01', expectedMinute: 7,
    input: thread(
      comment(7, 'The billing screen is throwing an error for some customers. Do we roll back the release now or wait for the payment trace?'),
      comment(18, 'We rolled back the release and the billing screen loaded on all five test accounts.'),
    ),
  },
  {
    id: 'dev-02', expectedMinute: 13,
    input: thread(
      comment(5, 'The driver is dropping off empty crates at the depot this afternoon.'),
      comment(13, 'The cold room is full until the evening truck leaves. The driver can only stay another ten minutes before the next stop.'),
      comment(24, 'The driver took the crates to the overflow depot. The depot lead received them before closing.'),
    ),
  },
  {
    id: 'dev-03', expectedMinute: 11,
    input: thread(
      comment(4, 'Payroll needs the final mileage totals before the noon file goes out.'),
      comment(11, 'The expense report shows 420 miles for the route, but the signed log shows 240. The person who signed it is out until lunch.'),
      comment(27, 'Payroll sent the file without the mileage entry and added it to the next run after the route lead checked the log.'),
    ),
  },
  {
    id: 'dev-04', expectedMinute: 8,
    input: thread(
      comment(8, 'Finance has not signed off on the revised quote. Procurement loses the quoted price at noon, and the vendor needs a purchase order to hold it.'),
      comment(19, 'The vendor extended the quote through Friday after the buyer called.'),
    ),
  },
  {
    id: 'dev-05', expectedMinute: 14,
    input: thread(
      comment(4, 'The two training sessions are on the calendar and the invitations are in draft.'),
      comment(14, 'The larger room has no hearing loop and the accessible room only seats twelve.', { id: '214' }),
      comment(14, 'There are nineteen attendees on the list and both rooms are available for just the one slot.', { id: '314' }),
      comment(25, 'The facilities coordinator booked a third room with a hearing loop and seats for all nineteen attendees.'),
    ),
  },
  {
    id: 'dev-06', expectedMinute: 9,
    input: thread(
      comment(2, 'The new starter collects a laptop at the office first thing tomorrow.'),
      comment(9, 'A spare is ready to hand over, but the standard security profile will not finish installing until tomorrow afternoon.'),
      comment(16, 'Could IT offer a loaner instead of handing over the laptop without the profile?'),
      comment(29, 'IT issued a configured loaner to the new starter at reception.'),
    ),
  },
  {
    id: 'dev-07', expectedMinute: 16,
    input: thread(
      comment(3, 'The landing page draft is in the launch folder.'),
      comment(9, 'Design has supplied a banner sized for the landing page.'),
      comment(16, 'Legal can review the customer quote tomorrow morning. The email driving traffic to this page goes out at nine today.'),
      comment(31, 'The campaign manager removed the quote and sent the email at nine.'),
    ),
  },
  {
    id: 'dev-08', expectedMinute: 12,
    input: thread(
      comment(12, 'Can someone make the call on reducing the rollout to one region? The reports only cover the pilot offices, and the other offices go live in an hour.'),
      comment(26, 'The release owner paused the other offices and kept the pilot running overnight.'),
    ),
  },
  {
    id: 'dev-09', expectedMinute: 15,
    input: thread(
      comment(6, 'The replacement cable is in stock at our nearest branch.'),
      comment(15, 'The customer has not confirmed the delivery address. If the branch misses this van, the next delivery is on Monday.'),
      comment(32, 'The support lead called the customer, who gave a different delivery address, and the branch printed a new label.'),
    ),
  },
  {
    id: 'dev-10', expectedMinute: 10,
    input: thread(
      comment(10, 'Choice for today: extend badge access for the visiting installers or arrange an escort. They need staff-only storage before the doors open, and we have one person on reception.'),
      comment(21, 'Facilities assigned an escort from the morning stock team. The installers signed in at reception.'),
    ),
  },
  {
    id: 'dev-11', expectedMinute: 17,
    input: thread(
      comment(8, 'The original rent payment still shows as pending in the bank portal.'),
      comment(17, 'The landlord says nothing has reached their account, and the grace period ends this afternoon. Sending again could pay the invoice twice.'),
      comment(22, 'The bank traced the first payment to an incorrect account number and returned it to the sender.'),
    ),
  },
  {
    id: 'dev-12', expectedMinute: 6,
    input: thread(
      comment(6, 'The product demo starts in twenty minutes. Would you present from the working recording, or show the live build that still loses the first search result on a slow connection?'),
      comment(22, 'The presenter used the recording for search and opened the live build for the settings walkthrough.'),
    ),
  },
  {
    id: 'dev-13', expectedMinute: 5,
    input: thread(
      comment(5, 'The last two export jobs hit the time limit. This customer needs all eight reports before their audit starts, and the overnight jobs have already used most of our queue.'),
      comment(20, 'The analyst ran the smallest two exports separately and delivered them to the customer.'),
    ),
  },
  {
    id: 'dev-14', expectedMinute: null, retrospective: true,
    input: thread(
      comment(5, 'For the record, the banner went out without the product image this morning. If we were making that call again, should we wait for design next time?'),
      comment(23, 'Analytics recorded a drop in visits from the email during the first hour.'),
    ),
  },
  {
    id: 'dev-15', expectedMinute: null, retrospective: true,
    input: thread(
      comment(5, 'Adding the handover notes from Tuesday. We learned the old supplier had stock only after the replacement order was paid for. Who should have checked the stock first?'),
      comment(14, 'Purchasing received the duplicate stock and returned three unopened boxes.'),
    ),
  },
  {
    id: 'dev-16', expectedMinute: null, retrospective: true,
    input: thread(
      comment(7, 'Should we just move the deadline? That was my message before yesterday’s meeting. Sharing it here since the revised schedule went out to the entire team last night.'),
      comment(15, 'All team leads acknowledged receipt of the revised schedule this morning.'),
    ),
  },
  {
    id: 'dev-17', expectedMinute: null,
    input: thread(
      comment(4, 'The weekly inventory count is on the shared calendar for Thursday morning. The updated shelf list is in the usual folder.'),
      comment(12, 'Please enter the totals in the inventory sheet and put the count sheets back on the clipboard.'),
      comment(21, 'Warehouse staff counted the stock and uploaded the completed sheet.'),
    ),
  },
  {
    id: 'dev-18', expectedMinute: null,
    input: thread(
      comment(4, 'There may be a snag here. Should we do the other thing before they need it or wait until someone gets back to us?'),
      comment(18, 'The team sent a revised seating chart to the building manager.'),
    ),
  },
  {
    id: 'dev-19', expectedMinute: null,
    input: thread(
      comment(9, 'Nothing is blocking the press release and there is no approval left to chase. Should we use the usual folder when we file the published copy?'),
      comment(19, 'Marketing saved the release in the press folder and shared the link internally.'),
    ),
  },
  {
    id: 'dev-20', expectedMinute: null,
    input: thread(
      comment(7, 'The test account is getting order confirmations meant for customers. Do we disable the confirmation job until we can isolate that account?'),
      comment(21, 'The order confirmations should be fine once someone has a chance to look at the test account.'),
      comment(26, 'Thanks for keeping an eye on this through the morning.'),
    ),
  },
  {
    id: 'dev-21', expectedMinute: null,
    input: thread(
      comment(9, 'The vendor can loan us a projector tonight, but our own unit is still at the repair shop and there is no written estimate for its return.', {
        updated: '2026-12-01T00:33:00.000Z',
      }),
      comment(29, 'The venue technician collected the loaner and tested it in the main room.'),
    ),
  },
  {
    id: 'dev-22', expectedMinute: null,
    input: thread(
      comment(3, 'The analyst put the customer mailing list into the handoff folder.'),
      comment(9, 'The list contains trial accounts that should not receive a renewal reminder. The mail provider starts sending in five minutes.', {
        visibility: { type: 'role', value: 'Administrators' },
      }),
      comment(27, 'The campaign owner paused the mail job and uploaded a new recipient list.'),
    ),
  },
];
