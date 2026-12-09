import { GetCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoClient, TABLE_NAME } from '../dynamodb';
import type { UnitExamAttempt, UnitExamId } from '@/domains/unit-exams/types';

function attemptKey(studentId: string, examId: UnitExamId) {
  return {
    PK: `USER#${studentId}`,
    SK: `UNIT_EXAM#${examId}`,
  };
}

function indexKey(studentId: string, examId: UnitExamId) {
  return {
    PK: `UNIT_EXAM_INDEX#${examId}`,
    SK: `USER#${studentId}`,
  };
}

function stripKeys<T = UnitExamAttempt>(item: Record<string, unknown>): T {
  const { PK: _pk, SK: _sk, ...rest } = item;
  void _pk;
  void _sk;
  return rest as unknown as T;
}

export class UnitExamRepository {
  static async getAttempt<T = UnitExamAttempt>(
    studentId: string,
    examId: UnitExamId,
  ): Promise<T | null> {
    const response = await dynamoClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: attemptKey(studentId, examId),
        ConsistentRead: true,
      }),
    );
    if (!response.Item) return null;
    return stripKeys<T>(response.Item);
  }

  static async saveAttempt<T extends { examId: UnitExamId; studentId: string }>(
    attempt: T,
  ): Promise<void> {
    await dynamoClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: TABLE_NAME,
              Item: {
                ...attemptKey(attempt.studentId, attempt.examId),
                ...attempt,
              },
            },
          },
          {
            Put: {
              TableName: TABLE_NAME,
              Item: {
                ...indexKey(attempt.studentId, attempt.examId),
                ...attempt,
              },
            },
          },
        ],
      }),
    );
  }

  static async listExamAttempts<T = UnitExamAttempt>(examId: UnitExamId): Promise<T[]> {
    const items: T[] = [];
    let cursor: Record<string, unknown> | undefined;

    do {
      const response = await dynamoClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `UNIT_EXAM_INDEX#${examId}` },
          ConsistentRead: true,
          ExclusiveStartKey: cursor,
        }),
      );
      for (const item of response.Items ?? []) {
        items.push(stripKeys<T>(item));
      }
      cursor = response.LastEvaluatedKey;
    } while (cursor);

    return items.sort((a, b) =>
      String((a as { studentName?: string }).studentName ?? '').localeCompare(
        String((b as { studentName?: string }).studentName ?? ''),
      ),
    );
  }
}
