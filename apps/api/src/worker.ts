import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';

// The second process: same code as the API, but it does not listen to anyone.
const app = await NestFactory.createApplicationContext(WorkerModule);
app.enableShutdownHooks();
