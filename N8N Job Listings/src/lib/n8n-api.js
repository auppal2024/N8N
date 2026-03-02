/**
 * n8n API Integration - Clean Version
 */

class N8nAPI {
  constructor() {
    this.apiUrl = process.env.N8N_API_URL || "http://localhost:5678";
    this.apiKey = process.env.N8N_API_KEY || "";
    this.retries = 3;
    this.retryDelay = 1000;
  }

  async testConnection() {
    try {
      const response = await fetch(`${this.apiUrl}/api/v1/workflows`, {
        headers: {
          "X-N8N-API-KEY": this.apiKey,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        console.log("✅ n8n connection successful");
        return true;
      } else {
        throw new Error(`n8n API error: ${response.status}`);
      }
    } catch (error) {
      console.error("❌ n8n connection failed:", error.message);
      throw error;
    }
  }

  async createWorkflow(workflow) {
    try {
      console.log("🏗️ Creating workflow in n8n...");

      const response = await fetch(`${this.apiUrl}/api/v1/workflows`, {
        method: "POST",
        headers: {
          "X-N8N-API-KEY": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: workflow.name,

          nodes: workflow.nodes || [],
          connections: workflow.connections || {},
          settings: workflow.settings || {
            saveDataErrorExecution: "all",
            saveDataSuccessExecution: "all",
            saveManualExecutions: true,
            saveExecutionProgress: false,
            executionTimeout: 3600,
            timezone: "UTC",
          },
        }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log("✅ Workflow created successfully");
        console.log(`📋 Workflow ID: ${result.id}`);
        console.log(`📋 Workflow Name: ${result.name}`);

        return {
          success: true,
          workflowId: result.id,
          name: result.name,
        };
      } else {
        const error = await response.text();
        throw new Error(`Failed to create workflow: ${error}`);
      }
    } catch (error) {
      console.error("❌ Workflow creation failed:", error.message);
      return { success: false, error: error.message };
    }
  }

  async activateWorkflow(workflowId) {
    try {
      const response = await fetch(
        `${this.apiUrl}/api/v1/workflows/${workflowId}/activate`,
        {
          method: "POST",
          headers: {
            "X-N8N-API-KEY": this.apiKey,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        console.log("✅ Workflow activated successfully");
        return true;
      } else {
        throw new Error(`Failed to activate workflow: ${response.status}`);
      }
    } catch (error) {
      console.error("❌ Failed to activate workflow:", error.message);
      return false;
    }
  }

  async getWorkflow(workflowId) {
    try {
      const response = await fetch(
        `${this.apiUrl}/api/v1/workflows/${workflowId}`,
        {
          headers: {
            "X-N8N-API-KEY": this.apiKey,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        return await response.json();
      } else {
        const error = await response.text();
        throw new Error(
          `Failed to get workflow: ${response.status} - ${error}`,
        );
      }
    } catch (error) {
      console.error("❌ Failed to get workflow:", error.message);
      throw error;
    }
  }

  async executeWorkflow(workflowId) {
    try {
      const response = await fetch(
        `${this.apiUrl}/api/v1/workflows/${workflowId}/execute`,
        {
          method: "POST",
          headers: {
            "X-N8N-API-KEY": this.apiKey,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        return await response.json();
      } else {
        const error = await response.text();
        throw new Error(
          `Failed to execute workflow: ${response.status} - ${error}`,
        );
      }
    } catch (error) {
      console.error("❌ Failed to execute workflow:", error.message);
      throw error;
    }
  }

  async getExecution(executionId) {
    try {
      const response = await fetch(
        `${this.apiUrl}/api/v1/executions/${executionId}`,
        {
          headers: {
            "X-N8N-API-KEY": this.apiKey,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        return await response.json();
      } else {
        const error = await response.text();
        throw new Error(
          `Failed to get execution: ${response.status} - ${error}`,
        );
      }
    } catch (error) {
      console.error("❌ Failed to get execution:", error.message);
      throw error;
    }
  }

  async deleteWorkflow(workflowId) {
    try {
      const response = await fetch(
        `${this.apiUrl}/api/v1/workflows/${workflowId}`,
        {
          method: "DELETE",
          headers: {
            "X-N8N-API-KEY": this.apiKey,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        console.log(`✅ Workflow ${workflowId} deleted successfully`);
        return true;
      } else {
        const error = await response.text();
        throw new Error(
          `Failed to delete workflow: ${response.status} - ${error}`,
        );
      }
    } catch (error) {
      console.error("❌ Failed to delete workflow:", error.message);
      throw error;
    }
  }

  async listWorkflows() {
    try {
      const response = await fetch(`${this.apiUrl}/api/v1/workflows`, {
        headers: {
          "X-N8N-API-KEY": this.apiKey,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        return await response.json();
      } else {
        const error = await response.text();
        throw new Error(`Failed to list workflows: ${response.status} - ${error}`);
      }
    } catch (error) {
      console.error("❌ Failed to list workflows:", error.message);
      throw error;
    }
  }
}

module.exports = N8nAPI;
