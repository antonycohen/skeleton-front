import { Navigate, Route, Routes } from 'react-router-dom';
import { LlmConfigDetailsManagerPage } from '../pages/details-llm-config-manager-page/details-llm-config-manager-page';
import { LlmIntentVersionsListManagerPage } from '../pages/list-llm-intent-versions-manager-page/list-llm-intent-versions-manager-page';
import { LlmIntentVersionDetailsManagerPage } from '../pages/details-llm-intent-version-manager-page/details-llm-intent-version-manager-page';
import { LlmRunsListManagerPage } from '../pages/list-llm-runs-manager-page/list-llm-runs-manager-page';
import { LlmRunDetailsManagerPage } from '../pages/details-llm-run-manager-page/details-llm-run-manager-page';
import { LlmAgentRunsListManagerPage } from '../pages/list-llm-agent-runs-manager-page/list-llm-agent-runs-manager-page';
import { LlmAgentRunDetailsManagerPage } from '../pages/details-llm-agent-run-manager-page/details-llm-agent-run-manager-page';

/** LLM observability, mounted at `/llm`: configuration, intent versions, runs, agent runs. */
export const AdminLlmRoutes = () => {
  return (
    <Routes>
      <Route index element={<Navigate to="runs" replace />} />
      <Route path="config" element={<LlmConfigDetailsManagerPage />} />
      <Route path="intents" element={<LlmIntentVersionsListManagerPage />} />
      <Route path="intents/:intentVersionId" element={<LlmIntentVersionDetailsManagerPage />} />
      <Route path="runs" element={<LlmRunsListManagerPage />} />
      <Route path="runs/:runId" element={<LlmRunDetailsManagerPage />} />
      <Route path="agent-runs" element={<LlmAgentRunsListManagerPage />} />
      <Route path="agent-runs/:agentRunId" element={<LlmAgentRunDetailsManagerPage />} />
      <Route path="*" element={<Navigate to="runs" replace />} />
    </Routes>
  );
};
