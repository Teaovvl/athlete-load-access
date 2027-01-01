/**
 * Under jsdom the global AbortController comes from jsdom, while Node's
 * fetch/Request accept only Node's AbortSignal. React Router and the HTTP
 * client both pass signals to Request/fetch, so the Node classes are put back.
 */
import { transferableAbortController } from 'node:util';

if (typeof window !== 'undefined') {
  const controller = transferableAbortController();
  Object.assign(globalThis, {
    AbortController: controller.constructor,
    AbortSignal: controller.signal.constructor,
  });
}
