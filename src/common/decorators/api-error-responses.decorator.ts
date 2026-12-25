import { applyDecorators } from '@nestjs/common';
import { ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ErrorResponse } from '../errors/error-response.dto';

export function ApiErrorResponses(...statuses: number[]) {
  const errorResponses = statuses.map((status) =>
    ApiResponse({
      status,
      description: 'Error response',
      type: ErrorResponse,
    }),
  );
  return applyDecorators(ApiBearerAuth(), ...errorResponses);
}
