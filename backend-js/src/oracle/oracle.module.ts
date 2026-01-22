import { Module } from '@nestjs/common';
import { OracleGateway } from './oracle.gateway';
import { OracleService } from './oracle.service';

@Module({
  providers: [OracleGateway, OracleService],
})
export class OracleModule { }
