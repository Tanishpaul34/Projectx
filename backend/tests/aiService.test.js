const mockGenerateContent = jest.fn();

jest.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: jest.fn().mockImplementation(() => {
      return {
        getGenerativeModel: jest.fn().mockImplementation(() => {
          return {
            generateContent: mockGenerateContent
          };
        })
      };
    })
  };
});

const { analyzeReviewAndDraftResponse } = require('../src/services/aiService');

describe('analyzeReviewAndDraftResponse', () => {
  const expectedResponse = {
    sentiment: "Positive",
    sentiment_score: 90,
    key_topics: ["Service"],
    urgency: "Low",
    drafted_response: "Thank you!"
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully parse a valid JSON response from Gemini', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () => JSON.stringify(expectedResponse)
      }
    });

    const result = await analyzeReviewAndDraftResponse("Great service!");
    expect(result).toEqual(expectedResponse);
  });

  it('should parse JSON even when wrapped in ```json markdown', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () => `\`\`\`json\n${JSON.stringify(expectedResponse)}\n\`\`\``
      }
    });

    const result = await analyzeReviewAndDraftResponse("Great service!");
    expect(result).toEqual(expectedResponse);
  });

  it('should parse JSON even when wrapped in generic ``` markdown', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () => `\`\`\`\n${JSON.stringify(expectedResponse)}\n\`\`\``
      }
    });

    const result = await analyzeReviewAndDraftResponse("Great service!");
    expect(result).toEqual(expectedResponse);
  });

  it('should pass brandVoice in the prompt', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () => JSON.stringify(expectedResponse)
      }
    });

    await analyzeReviewAndDraftResponse("Great service!", "Friendly");

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    const promptPassed = mockGenerateContent.mock.calls[0][0];
    expect(promptPassed).toContain('"Friendly" tone');
  });

  it('should handle errors and return fallback data', async () => {
    mockGenerateContent.mockRejectedValue(new Error("API Error"));

    const result = await analyzeReviewAndDraftResponse("Test");
    expect(result).toEqual({
      sentiment: "Neutral",
      sentiment_score: 50,
      key_topics: ["General"],
      urgency: "Medium",
      drafted_response: "Thank you for your feedback. We appreciate you taking the time to share your experience."
    });
  });
});
