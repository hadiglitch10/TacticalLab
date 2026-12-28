
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

if __package__:
    from .analysis.passing_engine import analyze_passing_options
    from .analysis.scenario_engine import generate_scenarios
    from .analysis.evaluation_engine import evaluate_scenario
    from .analysis.insights_engine import generate_batch_scenario_insights
    from .analysis.insight_schemas import (
        ScenarioInsightsRequest,
        ScenarioInsightsResponse,
    )
    from .analysis.schemas import (
        PassingOptionsRequest,
        PassingOptionsResponse,
        ScenarioEvaluationRequest,
        ScenarioEvaluationResponse,
        ScenarioRequest,
        ScenarioResponse,
    )
else:
    from analysis.evaluation_engine import evaluate_scenario
    from analysis.insights_engine import generate_batch_scenario_insights
    from analysis.insight_schemas import (
        ScenarioInsightsRequest,
        ScenarioInsightsResponse,
    )
    from analysis.scenario_engine import generate_scenarios
    from analysis.passing_engine import analyze_passing_options
    from analysis.schemas import (
        PassingOptionsRequest,
        PassingOptionsResponse,
        ScenarioEvaluationRequest,
        ScenarioEvaluationResponse,
        ScenarioRequest,
        ScenarioResponse,
    )

app = FastAPI(
    title="TacticalLab API",
    description="AI-Assisted Football Tactical Scenario Simulator",
    version="0.1.0"
)

# Allow requests from our React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to TacticalLab!",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "TacticalLab"
    }


@app.post(
    "/analyze/passing-options",
    response_model=PassingOptionsResponse,
)
def analyze_passing_options_endpoint(
    request: PassingOptionsRequest,
) -> PassingOptionsResponse:
    return analyze_passing_options(request)


@app.post(
    "/analyze/scenarios",
    response_model=ScenarioResponse,
)
def analyze_scenarios_endpoint(
    request: ScenarioRequest,
) -> ScenarioResponse:
    return generate_scenarios(request)


@app.post(
    "/analyze/scenarios/evaluate",
    response_model=ScenarioEvaluationResponse,
)
def evaluate_scenarios_endpoint(
    request: ScenarioEvaluationRequest,
) -> ScenarioEvaluationResponse:
    return evaluate_scenario(request)


@app.post(
    "/analyze/scenarios/insights",
    response_model=ScenarioInsightsResponse,
)
def analyze_scenario_insights_endpoint(
    request: ScenarioInsightsRequest,
) -> ScenarioInsightsResponse:
    return generate_batch_scenario_insights(request)
