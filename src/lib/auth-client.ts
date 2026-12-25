import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import type { authServer } from './better-auth';

export const authClient = createAuthClient({ plugins: [inferAdditionalFields<typeof authServer>()] });
