
import { Module } from '@nestjs/common';
import { HazardService } from './hazard.service';
import { HazardController } from './hazard.controller';
import { OnnxModule } from '../services/onnx.module';

@Module({
  imports: [OnnxModule],
  controllers: [HazardController],
  providers: [HazardService],
  exports: [HazardService],
})
export class HazardModule { }
