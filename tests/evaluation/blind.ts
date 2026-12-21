import { comment, thread } from '../threads';
import type { Scenario } from './scenarios';

// Reserved for the final evaluation after development and holdout review.
export const blind: readonly Scenario[] = [
  {
    id: 'blind-01', expectedMinute: 13,
    input: thread(
      comment(4, 'The translation agency sent back the Spanish inserts for the retail starter kits.'),
      comment(13, 'Two inserts give different return addresses. Our distributor needs the packed kits by four today and the translator is away until tomorrow.'),
      comment(32, 'Fulfilment left the affected inserts out and sent the kits with a separate address card supplied by the distributor.'),
    ),
  },
  {
    id: 'blind-02', expectedMinute: 8,
    input: thread(
      comment(8, 'Can the team sign off on just the uncontested part of the invoice? Paying everything today keeps the discount, but the crane rental still appears twice on the vendor statement.'),
      comment(25, 'Accounts paid the undisputed lines. The vendor issued a credit for the second crane rental.'),
    ),
  },
  {
    id: 'blind-03', expectedMinute: 15,
    input: thread(
      comment(5, 'Tomorrow’s onboarding group includes six people joining from home.'),
      comment(15, 'The guest office accounts expire tonight, and the replacement accounts will only be ready after tomorrow’s orientation. The presenter can admit people from the waiting room one at a time.'),
      comment(27, 'The coordinator moved orientation to the afternoon. All six new starters joined from their replacement accounts.'),
    ),
  },
  {
    id: 'blind-04', expectedMinute: 12,
    input: thread(
      comment(3, 'The next import from the stock system is scheduled to start at two.'),
      comment(12, 'On the dry run the import skipped barcodes with a leading zero.', { id: '412' }),
      comment(12, 'The warehouse can work from paper for this shift if we stop the import. If it goes ahead, pickers may see empty shelves in the app where there is stock.', { id: '512' }),
      comment(38, 'The warehouse paused the import and printed the remaining pick lists for the shift.'),
    ),
  },
  {
    id: 'blind-05', expectedMinute: 9,
    input: thread(
      comment(9, 'I need a call on which seats to open for general sale. Saving the front rows gives our community partners space together, but their count will land an hour after the public booking window opens.'),
      comment(41, 'Ticketing held two rows for the partners and opened the rest of the hall to public bookings.'),
    ),
  },
  {
    id: 'blind-06', expectedMinute: null, retrospective: true,
    input: thread(
      comment(7, 'Picking up the minutes from last Thursday: do we ask the caterer to switch the menu? That was only on the agenda because the substitute had already been delivered, and everyone ate it at lunch.'),
      comment(23, 'The caterer reimbursed the difference in price for the substitute meal.'),
    ),
  },
  {
    id: 'blind-07', expectedMinute: null,
    input: thread(
      comment(8, 'The monthly equipment inspection is in the calendar. Please use the new clipboard checklist and put the completed sheet in the usual binder.'),
      comment(21, 'Maintenance inspected the equipment and filed the signed sheet in the binder.'),
    ),
  },
  {
    id: 'blind-08', expectedMinute: null,
    input: thread(
      comment(10, 'Do we close registration before the fire marshal checks the layout? We only have room for twenty more seats if the side aisle can stay as narrow as it is in the drawing.'),
      comment(25, 'The fire marshal checked the layout and asked to have the side aisle widened.', {
        updated: '2026-12-01T00:39:00.000Z',
      }),
      comment(37, 'We will see how many seats there are once someone updates the drawing.'),
    ),
  },
];
