import 'server-only';

import {
  AdminConfirmSignUpCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  ListUsersCommand,
  type AttributeType,
} from '@aws-sdk/client-cognito-identity-provider';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { COGNITO_USER_POOL_ID, cognitoClient } from './cognito';
import { dynamoClient, TABLE_NAME } from './dynamodb';

export type ManagedRole = 'student' | 'teacher' | 'parent';

export interface ManagedUserSummary {
  username: string;
  sub: string;
  email: string;
  name: string;
  role: string;
  status: string;
  enabled: boolean;
  createdAt?: string;
}

const VALID_ROLES = new Set<ManagedRole>(['student', 'teacher', 'parent']);

function attrMap(attrs?: AttributeType[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const attr of attrs ?? []) {
    if (attr.Name && attr.Value !== undefined) {
      out[attr.Name] = attr.Value;
    }
  }
  return out;
}

export function validatePasswordInput(password: string): string {
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  if (trimmed.length > 128) {
    throw new Error('Password must be 128 characters or fewer.');
  }
  return trimmed;
}

export function validateNewUserInput(input: {
  name: string;
  email: string;
  password: string;
  role: string;
  gradeLevel?: number;
}): {
  name: string;
  email: string;
  password: string;
  role: ManagedRole;
  gradeLevel?: number;
} {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error('Enter a full name between 2 and 80 characters.');
  }

  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address (used as the login ID).');
  }

  const password = validatePasswordInput(input.password);
  const role = (input.role || 'student') as ManagedRole;
  if (!VALID_ROLES.has(role)) {
    throw new Error('Role must be student, teacher, or parent.');
  }

  let gradeLevel: number | undefined;
  if (role === 'student' && input.gradeLevel !== undefined) {
    if (!Number.isInteger(input.gradeLevel) || input.gradeLevel < 1 || input.gradeLevel > 12) {
      throw new Error('Grade level must be between 1 and 12.');
    }
    gradeLevel = input.gradeLevel;
  }

  return { name, email, password, role, gradeLevel };
}

export async function listManagedUsers(): Promise<ManagedUserSummary[]> {
  if (!COGNITO_USER_POOL_ID) {
    throw new Error('Cognito user pool is not configured.');
  }

  const users: ManagedUserSummary[] = [];
  let paginationToken: string | undefined;

  do {
    const response = await cognitoClient.send(
      new ListUsersCommand({
        UserPoolId: COGNITO_USER_POOL_ID,
        Limit: 60,
        PaginationToken: paginationToken,
      }),
    );

    for (const user of response.Users ?? []) {
      const attrs = attrMap(user.Attributes);
      users.push({
        username: user.Username || '',
        sub: attrs.sub || user.Username || '',
        email: attrs.email || '',
        name: attrs.name || attrs.email || user.Username || 'User',
        role: attrs['custom:role'] || 'student',
        status: user.UserStatus || 'UNKNOWN',
        enabled: user.Enabled !== false,
        createdAt: user.UserCreateDate?.toISOString(),
      });
    }

    paginationToken = response.PaginationToken;
  } while (paginationToken);

  return users.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createManagedUser(rawInput: {
  name: string;
  email: string;
  password: string;
  role: string;
  gradeLevel?: number;
}): Promise<ManagedUserSummary> {
  if (!COGNITO_USER_POOL_ID) {
    throw new Error('Cognito user pool is not configured.');
  }

  const input = validateNewUserInput(rawInput);

  const created = await cognitoClient.send(
    new AdminCreateUserCommand({
      UserPoolId: COGNITO_USER_POOL_ID,
      Username: input.email,
      MessageAction: 'SUPPRESS',
      UserAttributes: [
        { Name: 'email', Value: input.email },
        { Name: 'email_verified', Value: 'true' },
        { Name: 'name', Value: input.name },
        { Name: 'custom:role', Value: input.role },
      ],
    }),
  );

  const username = created.User?.Username || input.email;
  await cognitoClient.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: COGNITO_USER_POOL_ID,
      Username: username,
      Password: input.password,
      Permanent: true,
    }),
  );

  const attrs = attrMap(created.User?.Attributes);
  const sub = attrs.sub || username;
  const now = new Date().toISOString();

  await dynamoClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: `USER#${sub}`,
        SK: 'PROFILE',
        display_name: input.name,
        email: input.email,
        role: input.role,
        ...(input.gradeLevel !== undefined ? { grade_level: input.gradeLevel } : {}),
        xp_total: 0,
        platform_level: 1,
        streak_count: 0,
        belt_exam_passed: 0,
        created_at: now,
        updated_at: now,
      },
    }),
  );

  return {
    username,
    sub,
    email: input.email,
    name: input.name,
    role: input.role,
    status: 'CONFIRMED',
    enabled: true,
    createdAt: now,
  };
}

export async function resetManagedUserPassword(input: {
  username: string;
  password: string;
  status?: string;
}): Promise<void> {
  if (!COGNITO_USER_POOL_ID) {
    throw new Error('Cognito user pool is not configured.');
  }

  const username = input.username.trim();
  if (!username) {
    throw new Error('Missing user identifier.');
  }

  const password = validatePasswordInput(input.password);

  if (input.status === 'UNCONFIRMED') {
    await cognitoClient.send(
      new AdminConfirmSignUpCommand({
        UserPoolId: COGNITO_USER_POOL_ID,
        Username: username,
      }),
    );
  }

  await cognitoClient.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: COGNITO_USER_POOL_ID,
      Username: username,
      Password: password,
      Permanent: true,
    }),
  );

  await cognitoClient
    .send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: COGNITO_USER_POOL_ID,
        Username: username,
        UserAttributes: [{ Name: 'email_verified', Value: 'true' }],
      }),
    )
    .catch(() => {
      // Ignore if email attribute is absent on legacy synthetic accounts
    });
}
