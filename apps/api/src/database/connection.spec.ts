import { Logger } from '@nestjs/common';
import { createPool } from './connection.js';

describe('createPool', () => {
  it('survives when the server closes an idle connection', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
    const pool = createPool({});
    // Without a listener, emitting an error throws it.
    pool.emit('error', new Error('Connection terminated'), {} as never);
    expect(warn).toHaveBeenCalledWith('Connection terminated');
    await pool.end();
  });
});
