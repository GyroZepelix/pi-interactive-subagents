// Host Pi bootstrap. Do NOT use CLI --tools read,... with an override
// extension: failure to load that extension would expose the host built-ins.
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [entry, config] = process.argv.slice(2);
const role = JSON.parse(readFileSync(config, 'utf8'));
const sdk = await import(pathToFileURL(entry));
const factories = new Map([
  ['read', sdk.createReadToolDefinition], ['write', sdk.createWriteToolDefinition],
  ['edit', sdk.createEditToolDefinition], ['bash', sdk.createBashToolDefinition],
  ['ls', sdk.createLsToolDefinition], ['find', sdk.createFindToolDefinition], ['grep', sdk.createGrepToolDefinition],
]);
function call(tool, args, signal) {
  return new Promise((resolve, reject) => {
    const failed = () => reject(Error('Guest unavailable or operation interrupted. No host fallback.'));
    const req = request({ socketPath: role.socket, method: 'POST', signal, agent: false }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('error', failed);
      res.on('end', () => {
        if (res.statusCode !== 200) return failed();
        try { resolve(JSON.parse(body)); } catch { failed(); }
      });
    });
    req.on('error', failed);
    req.end(JSON.stringify({ tool, args }));
  });
}
const customTools = role.tools.map(name => {
  // Reuse only the public parameter schemas. Even path normalization,
  // MIME detection and search subprocesses must run on the other side.
  const { parameters, label, promptSnippet } = factories.get(name)(role.cwd);
  return { name, label, parameters, promptSnippet, description: `${promptSnippet} inside the Linux guest only.`,
    execute: (_id, args, signal) => call(name, args, signal) };
});
const tools = [...role.tools, 'ask_question'];
const sessionManager = sdk.SessionManager.open(process.env.PI_SUBAGENT_SESSION);
const cwd = dirname(config);
const { prompt } = role;
const instructions = `Only guest tools are available. Guest cwd: ${role.cwd}. Persist work under /workspace. ` +
  `Read-only skills: ${role.skills.map(name => '/skills/' + name + '/SKILL.md').join(', ') || 'none'}.`;
const services = await sdk.createAgentSessionServices({ cwd, agentDir: sdk.getAgentDir(),
  settingsManager: sdk.SettingsManager.inMemory(),
  resourceLoaderOptions: {
    noExtensions: true, noSkills: true, noThemes: true, noContextFiles: true, noPromptTemplates: true,
    systemPrompt: '', appendSystemPrompt: [],
    systemPromptOverride: () => prompt.mode === 'replace' ? prompt.role : undefined,
    appendSystemPromptOverride: () => [prompt.defaultAppend, prompt.mode === 'append' && prompt.role, instructions].filter(Boolean),
    additionalExtensionPaths: [fileURLToPath(new URL('./subagent-runtime-control.ts', import.meta.url))],
    extensionFactories: [pi => {
      pi.on('before_agent_start', event => { event.systemPromptOptions.cwd = role.cwd; });
      pi.on('user_bash', () => ({ result: { output: 'Host shell disabled', exitCode: 1, cancelled: true, truncated: false } }));
      pi.on('session_before_switch', () => ({ cancel: true }));
      pi.on('session_before_fork', () => ({ cancel: true }));
    }],
  },
});
const { modelRuntime } = services;
const model = modelRuntime.getModel(role.provider, role.model);
if (!model || model.api !== role.api || modelRuntime.getError() || !modelRuntime.hasConfiguredAuth(model.provider) ||
    services.resourceLoader.getExtensions().errors.length || sessionManager.getSessionId() !== role.sessionId) {
  throw Error('Sandbox model, role or protected runtime unavailable');
}
const created = await sdk.createAgentSessionFromServices({ services, sessionManager, model,
  thinkingLevel: role.thinking ?? undefined, tools, customTools, scopedModels: [{ model }] });
const { session } = created;
if (created.modelFallbackMessage || session.model?.provider !== role.provider || session.model?.id !== role.model ||
    session.getAllTools().length !== tools.length || !tools.every(name => session.getActiveToolNames().includes(name)) ||
    customTools.some(tool => session.getToolDefinition(tool.name)?.execute !== tool.execute)) {
  throw Error('Guest loadout mismatch');
}
const runtime = new sdk.AgentSessionRuntime(session, services, async () => { throw Error('Session replacement denied'); });
sdk.initTheme('dark', true);
await new sdk.InteractiveMode(runtime, { initialMessage: role.task }).run();
