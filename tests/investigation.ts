import { comment, thread } from './threads';

export const situation = 'A customer wants a replacement parcel for an order.';
export const deadline = 'The dispatch deadline is 4:30 pm today.';
export const carrier = 'The carrier shows no pickup scan for the original parcel.';
export const released = 'We released a replacement parcel before the last truck left.';
export const paused = 'We paused the replacement and called the depot.';

export function investigationThread(ending = released) {
  return thread(comment(1, situation), comment(2, deadline), comment(3, carrier), comment(4, ending));
}
