import { comment, thread } from '../threads';
import type { Scenario } from './scenarios';

// Keep these cases out of development runs. Evaluate this set after the rules are fixed.
export const holdout: readonly Scenario[] = [
  {
    id: 'holdout-01', expectedMinute: 12,
    input: thread(
      comment(3, 'The print shop gave us a slot for the conference programme today.'),
      comment(12, 'One speaker still has not cleared the biography. If the shop gives away the slot, the programmes will come after the conference.'),
      comment(26, 'The editor sent the file to print with the speaker’s name and session title only.'),
    ),
  },
  {
    id: 'holdout-02', expectedMinute: 8,
    input: thread(
      comment(8, 'The accessibility update is ready to ship, but applying it also enables the new navigation for every account. The support folks have only seen the old navigation and are all on calls until three.'),
      comment(19, 'Release engineering separated the two changes and shipped the accessibility update on its own.'),
    ),
  },
  {
    id: 'holdout-03', expectedMinute: 15,
    input: thread(
      comment(6, 'The catering team is preparing box lunches for the offsite.'),
      comment(15, 'The venue has written confirmation for forty meals, including six vegetarian meals.', { id: '615' }),
      comment(15, 'The final headcount is forty-six. The venue chef needs the final number now to have everything ready by noon.', { id: '715' }),
      comment(30, 'The event lead ordered six more meals from a cafe and collected them during the morning break.'),
    ),
  },
  {
    id: 'holdout-04', expectedMinute: 10,
    input: thread(
      comment(10, 'Mind making the call on the courier? Paying for the dedicated van keeps the installation date. Sharing the regular load saves the delivery charge but puts the equipment two days behind.'),
      comment(24, 'The buyer booked the dedicated van and the warehouse loaded the equipment before lunch.'),
    ),
  },
  {
    id: 'holdout-05', expectedMinute: 16,
    input: thread(
      comment(4, 'I put the revised service fees into the spreadsheet this morning.'),
      comment(9, 'Sales will start using the spreadsheet for new quotes when they come on shift.'),
      comment(16, 'The contract desk says the old fee still applies to prospects who already received a draft. The spreadsheet cannot tell whether a draft went out.'),
      comment(28, 'Sales disabled automatic quotes and checked the open prospects against the outbound mail log.'),
    ),
  },
  {
    id: 'holdout-06', expectedMinute: 7,
    input: thread(
      comment(7, 'Could we offer a callback instead of leaving the line open? There are forty callers waiting and the only two agents are due to finish their shift in fifteen minutes.'),
      comment(20, 'The supervisor switched the queue to callbacks and kept two urgent cases with the evening team.'),
    ),
  },
  {
    id: 'holdout-07', expectedMinute: null, retrospective: true,
    input: thread(
      comment(2, 'I copied the question from the changes meeting: can we turn the new approval form off until finance is ready? We left it on yesterday and the backlog is already cleared.'),
      comment(19, 'Finance reported that the last three requests were processed before the morning standup.'),
    ),
  },
  {
    id: 'holdout-08', expectedMinute: null, retrospective: true,
    input: thread(
      comment(6, 'Documenting what happened on Monday. The organiser signed the venue addendum before anyone noticed the extra cleaning charge. Could we have got the charge waived before paying?'),
      comment(18, 'Accounts received the venue invoice and matched it against the signed addendum.'),
    ),
  },
  {
    id: 'holdout-09', expectedMinute: null,
    input: thread(
      comment(5, 'The maintenance window is booked for Wednesday, and the help desk already has a copy of the notice.'),
      comment(11, 'Would you add the notice to the usual folder and tick off the handoff item while you are there?'),
      comment(23, 'The shift lead filed the notice and marked the handoff item complete.'),
    ),
  },
  {
    id: 'holdout-10', expectedMinute: null,
    input: thread(
      comment(8, 'The branch needs an answer before its delivery slot goes to another store. Should we send the older batch if the new shipment has not reached the loading bay?'),
      comment(17, 'The branch reported that the new shipment arrived before the slot expired.', {
        visibility: { type: 'role', value: 'Warehouse leads' },
      }),
      comment(22, 'I can keep an eye on the delivery schedule if that would help.'),
    ),
  },
  {
    id: 'holdout-11', expectedMinute: null,
    input: thread(
      comment(5, 'There is some uncertainty about the other option, but I think what they asked for is probably still fine.'),
      comment(14, 'Can we talk this through before someone needs an answer? I missed the initial conversation.'),
      comment(25, 'The coordinator reserved the smaller training room for the afternoon session.'),
    ),
  },
];
