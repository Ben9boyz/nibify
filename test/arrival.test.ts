import { render, screen, waitFor } from '@testing-library/svelte';
import Arrival from '../src/parts/Arrival.svelte';

describe('the arrival note', () => {
  it('says Nibify is in the room, then leaves', async () => {
    render(Arrival, { staysMs: 20 });
    expect(screen.getByRole('status').textContent).toMatch(/nibify is in the room/i);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});
