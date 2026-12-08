# Exporting workflow JSON
In n8n open each workflow > the three-dot menu > Download. Do this for all 7 workflows (IDs in README.md).
Import order on a new instance: Error Handler, Persist, Job Intake, Processor, Intake, Review, Analytics, then fix the workflow IDs inside the
three "Execute Workflow" nodes (Intake -> Processor, Processor -> Persist, Processor -> Job Intake) and recreate the 12 data tables.
