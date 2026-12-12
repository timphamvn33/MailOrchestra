import json

from app.agents.agent1_email_analysis.classifier import classify_email


def main() -> None:
    result = classify_email(
        "Example invoice",
        "This fictional invoice for 25 dollars is due next week.",
    )
    print(json.dumps(result))


if __name__ == "__main__":
    main()
