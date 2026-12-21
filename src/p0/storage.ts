import { randomUUID } from 'node:crypto';
import { kvs, ForgeKvsAPIError, MetadataField, type PolicySetOptions } from '@forge/kvs';

export async function probeStorage() {
  const key = 'p0-' + randomUUID();
  const options: PolicySetOptions = {
    keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'SECONDS', value: 120 },
  };
  try {
    const start = Date.now();
    await kvs.set(key, 'first', options);
    const read = await kvs.get<string>(key, { metadataFields: [MetadataField.EXPIRE_TIME] });
    if (read?.value !== 'first') return { read: false };
    const ttl = Date.parse(read.expireTime ?? '') - start;
    let rejected = false, http = 0, conflict = false;
    try {
      await kvs.set(key, 'second', options);
    } catch (error) {
      rejected = true;
      if (error instanceof ForgeKvsAPIError) {
        http = error.responseDetails.status;
        conflict = http === 409 || /already.exists|conflict/i.test(error.code);
      }
    }
    const intact = (await kvs.get(key)) === 'first';
    return { read: true, ttlConfirmed: ttl > 0 && ttl <= 130000, rejected, http, conflict, intact };
  } catch {
    return { read: false };
  }
}
