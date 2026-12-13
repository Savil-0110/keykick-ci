// Задачи «Школы» и пенальти: аддитивная сборка из content-файлов, проверка — в движке (тест падает на ошибке в JSON).
import tasksJson from '../../content/tasks.json';
import tasks12 from '../../content/tasks-1-2.json';
import tasks34 from '../../content/tasks-3-4.json';
import tasks56 from '../../content/tasks-5-6.json';
import tasks78 from '../../content/tasks-7-8.json';
import { parseTasks } from '../../engine/school/tasks';

export const tasks = parseTasks([...tasksJson, ...tasks12, ...tasks34, ...tasks56, ...tasks78]);
