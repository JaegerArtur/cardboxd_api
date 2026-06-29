import { Module } from '@nestjs/common';
import { PlaySessionsController } from './play-sessions.controller';
import { PlaySessionsService } from './play-sessions.service';

@Module({
  controllers: [PlaySessionsController],
  providers: [PlaySessionsService],
  exports: [PlaySessionsService],
})
export class PlaySessionsModule {}
