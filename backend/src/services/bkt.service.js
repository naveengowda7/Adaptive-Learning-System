const axios = require('axios');

const ML_URL = process.env.ML_SERVICE_URL || 'http://ml-service:5000';

async function updateBKT(userId, answers) {
  try {
    const { data } = await axios.post(`${ML_URL}/bkt/update`, {
      userId: userId.toString(),
      answers,
    }, { timeout: 8000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] update failed:', err.message);
    return null;
  }
}

async function getBKTState(userId) {
  try {
    const { data } = await axios.get(`${ML_URL}/bkt/state/${userId}`, { timeout: 5000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] getState failed:', err.message);
    return null;
  }
}

async function predictPassProbability(userId, moduleConcepts, difficulty) {
  try {
    const { data } = await axios.post(`${ML_URL}/bkt/predict`, {
      userId: userId.toString(),
      moduleConcepts,
      difficulty,
    }, { timeout: 5000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] predict failed:', err.message);
    return null;
  }
}

async function analyseFailure(userId, moduleConcepts, failedConcepts, quizScore) {
  try {
    const { data } = await axios.post(`${ML_URL}/bkt/analyse-failure`, {
      userId: userId.toString(),
      moduleConcepts,
      failedConcepts,
      quizScore,
    }, { timeout: 8000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] analyseFailure failed:', err.message);
    return null;
  }
}

async function analyseCodeFailure(userId, failedConcepts, passRate) {
  try {
    const { data } = await axios.post(`${ML_URL}/bkt/analyse-code-failure`, {
      userId: userId.toString(),
      failedConcepts,
      passRate,
    }, { timeout: 8000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] analyseCodeFailure failed:', err.message);
    return null;
  }
}

async function isConceptMastered(userId, conceptId) {
  try {
    const { data } = await axios.get(
      `${ML_URL}/bkt/mastery/${userId}/${conceptId}`,
      { timeout: 5000 }
    );
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] isConceptMastered failed:', err.message);
    return null;
  }
}

async function getForgettingReport(userId) {
  try {
    const { data } = await axios.get(
      `${ML_URL}/bkt/forgetting/${userId}`,
      { timeout: 5000 }
    );
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[BKT] getForgettingReport failed:', err.message);
    return null;
  }
}

module.exports = {
  updateBKT,
  getBKTState,
  predictPassProbability,
  analyseFailure,
  analyseCodeFailure,
  isConceptMastered,
  getForgettingReport,
};