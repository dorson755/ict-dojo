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

function stripKeys(item: Record<string, unknown>): UnitExamAttempt {
  const { PK: _pk, SK: _sk, ...rest } = item;
  void _pk;
  void _sk;
  return rest as unknown as UnitExamAttempt;
}

export class UnitExamRepository {
  static async getAttempt(
    studentId: string,
    examId: UnitExamId,
  ): Promise<UnitExamAttempt | null> {
    const response = await dynamoClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: attemptKey(studentId, examId),
        ConsistentRead: true,
      }),
    );
    if (!response.Item) return null;
    return stripKeys(response.Item);
  }

  static async saveAttempt(attempt: UnitExamAttempt): Promise<void> {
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

  static async listExamAttempts(examId: UnitExamId): Promise<UnitExamAttempt[]> {
    const items: UnitExamAttempt[] = [];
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
        items.push(stripKeys(item));
      }
      cursor = response.LastEvaluatedKey;
    } while (cursor);

    return items.sort((a, b) => a.studentName.localeCompare(b.studentName));
  }
}
