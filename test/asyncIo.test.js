import assert from 'node:assert/strict';
import { after, it } from 'node:test';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Config } from '#YukiLib/config';
import { Logger } from '#YukiLib/logger';
import { Yaml } from '#YukiLib/yaml';
import { parseLogLines } from './loggerFixture.js';

const ROOT = await mkdtemp(join(tmpdir(), 'ysyuki-async-'));
Logger.stdout = false;
Logger.logDir = join(ROOT, 'logs');
Config.setRootDir(ROOT);

after(async () => {
    await Logger.close();
    Logger.stdout = true;
    Logger.logDir = null;
    Config.setRootDir(null);
    await rm(ROOT, { recursive: true, force: true });
});

it('并发初始化共享读取，失败缓存到 reload，切换根目录废弃旧读取', async () => {
    const file = join(ROOT, 'config.yaml');
    const first = Config.configRead();
    assert.equal(first, Config.configRead());
    assert.equal(await first, false);
    await writeFile(file, 'port: 1234');
    assert.equal(await Config.init(), false);
    assert.equal(await Config.reload(), true);
    assert.equal(Config.getConfig('port'), 1234);
    await writeFile(join(ROOT, 'dev.config.yaml'), 'port: 5678');
    assert.equal(Config.isDev(), false);
    const loading = Config.reload();
    assert.equal(Config.getConfig('port'), 1234);
    assert.equal(await loading, true);
    assert.equal(Config.getConfig('port'), 5678);
    const stale = Config.reload();
    Config.setRootDir(join(ROOT, 'other'));
    assert.equal(await stale, false);
    assert.equal(Config.getConfig('port'), false);
    assert.equal(Config.isDev(), false);
});

it('异步文件读取与批量追加允许事件循环推进，跨批日志顺序保持一致', async () => {
    await Logger.flush();
    Logger.logDir = join(ROOT, 'ordered');
    const file = join(ROOT, 'sample.yaml');
    await writeFile(file, 'port: 1');
    let advanced = false;
    setImmediate(() => { advanced = true; });
    const read = Yaml.parseFile(file);
    assert.ok(read instanceof Promise);
    for (let i = 0; i < 3000; i++) {
        Logger.warn(String(i));
    }
    assert.ok(Logger.stats.pendingBytes > 0);
    await Promise.all([read, Logger.close()]);
    assert.equal(advanced, true);
    assert.equal(Logger.stats.pendingBytes, 0);
    const names = (await readdir(Logger.logDir)).sort();
    const contents = await Promise.all(names.map((name) => readFile(join(Logger.logDir, name), 'utf8')));
    assert.deepEqual(parseLogLines(contents.join('')).map((entry) => entry.message),
        Array.from({ length: 3000 }, (_, i) => String(i)));
});

it('超过队列上限和文件写入失败可观察，下一批可恢复', async () => {
    const before = Logger.stats;
    Logger.warn('x'.repeat(8 * 1024 * 1024));
    assert.equal(Logger.stats.droppedLines, before.droppedLines + 1);
    await writeFile(join(ROOT, 'blocker'), '');
    Logger.logDir = join(ROOT, 'blocker', 'blocked');
    Logger.warn('failed');
    Logger.logDir = join(ROOT, 'recovered');
    Logger.warn('ok');
    await Logger.flush();
    assert.equal(Logger.stats.failedLines, before.failedLines + 1);
    assert.equal(Logger.stats.pendingBytes, 0);
    assert.equal((await readdir(Logger.logDir)).length, 1);
});
