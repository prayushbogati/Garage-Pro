import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from './error-codes';

describe('Error contract', () => {
  const openapiPath = join(__dirname, '../../../openapi.json');
  const document = JSON.parse(readFileSync(openapiPath, 'utf8'));
  const errorCodeSchema = document.components?.schemas?.ErrorCode;

  it('exposes the ErrorCode enum schema in OpenAPI', () => {
    expect(errorCodeSchema).toBeDefined();
    expect(errorCodeSchema.type).toBe('string');
    expect(Array.isArray(errorCodeSchema.enum)).toBe(true);
  });

  it('documents every ErrorCode value in OpenAPI', () => {
    const documented = new Set(errorCodeSchema.enum);
    const allCodes = Object.values(ErrorCode);
    for (const code of allCodes) {
      expect(documented.has(code)).toBe(true);
    }
    expect(allCodes.length).toBeGreaterThan(0);
  });
});
