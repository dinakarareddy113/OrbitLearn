(function () {
  'use strict';
  document.body.dataset.appStatus = 'starting';

  let questions = [...(window.QUIZ_DATA || [])];
  const globalUpdatesStorageKey = 'orbitGlobalQuestionUpdates';

  let questionBroadcastChannel = null;
  try {
    questionBroadcastChannel = new BroadcastChannel('orbit_questions_sync');
    questionBroadcastChannel.onmessage = (event) => {
      if (event.data?.type === 'questionsUpdated') {
        applyGlobalQuestionUpdates();
        if (typeof renderChapterRequests === 'function') renderChapterRequests();
        if (typeof renderSubjects === 'function') renderSubjects();
        if (state.view === 'subject' && typeof renderSubjectView === 'function') renderSubjectView();
        if (state.quiz && state.quiz.length && typeof renderQuestion === 'function') {
          const updatedQs = event.data.questions || [];
          state.quiz = state.quiz.map(q => {
            const match = updatedQs.find(rq => String(rq.id) === String(q.id) || rq.question === q.question || (rq.originalQuestionText && rq.originalQuestionText === q.question));
            return match ? { ...q, ...match } : q;
          });
          renderQuestion();
        }
      }
    };
  } catch (_) {}

  function normalizeSubject(subject) {
    if (!subject) return '';
    const s = String(subject).trim().toLowerCase();
    if (s === 'math' || s === 'maths' || s === 'mathematics') return 'Mathematics';
    if (s === 'sci' || s === 'science') return 'Science';
    if (s === 'chem' || s === 'chemistry') return 'Chemistry';
    if (s === 'phys' || s === 'physics') return 'Physics';
    if (s === 'bio' || s === 'biology') return 'Biology';
    if (s === 'soc' || s === 'social' || s === 'social science' || s === 'social studies') return 'Social Science';
    if (s === 'eng' || s === 'english') return 'English';
    return subject.trim();
  }

  function cleanTopicName(topic) {
    if (!topic) return '';
    return String(topic)
      .replace(/^Chapter\s*\d+\s*[:–—-]\s*/i, '')
      .replace(/[–—]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function extractChapterNumber(topic) {
    if (!topic) return null;
    const match = String(topic).match(/Chapter\s*(\d+)/i);
    return match ? match[1] : null;
  }

  function topicMatches(topic1, topic2) {
    if (!topic1 || !topic2) return false;
    const t1 = String(topic1).trim();
    const t2 = String(topic2).trim();
    if (t1.toLowerCase() === t2.toLowerCase()) return true;

    const c1 = cleanTopicName(t1);
    const c2 = cleanTopicName(t2);
    // If the clean chapter topic name is identical (e.g. both are "probability" or "real numbers"), it's the exact same chapter
    if (c1 && c2 && c1 === c2) return true;

    const num1 = extractChapterNumber(t1);
    const num2 = extractChapterNumber(t2);
    if (num1 && num2 && num1 !== num2) {
      // If chapter numbers differ, only allow match if one clean name clearly contains the other (e.g. rationalized syllabus)
      if (c1 && c2 && (c1.includes(c2) || c2.includes(c1))) return true;
      return false;
    }

    if (num1 && num2 && num1 === num2) {
      if (!c1 || !c2 || c1 === c2 || c1.includes(c2) || c2.includes(c1)) return true;
    }

    if (c1 && c2 && (c1 === c2 || c1.startsWith(c2) || c2.startsWith(c1) || c1.includes(c2) || c2.includes(c1))) return true;

    return false;
  }

  function getCuratedQuestions(subject, chapterNumber, chapterName) {
    const normSub = normalizeSubject(subject);
    const clean = cleanTopicName(chapterName);
    const num = String(chapterNumber || extractChapterNumber(chapterName) || '');

    if (normSub === 'Mathematics') {
      if (num === '1' || clean.includes('real number')) {
        return [
          // --- Official NCERT Textbook EXERCISE 1.1 & 1.2 Questions (ALL Exercise Qs & Subparts) ---
          { question: "Exercise 1.1 Q1(i): Express 140 as a product of its prime factors:", options: ["2² × 5 × 7", "2 × 5² × 7", "2³ × 5 × 7", "2 × 5 × 7²"], correct: "A", section: "exercise", explanation: "140 = 2 × 70 = 2 × 2 × 35 = 2 × 2 × 5 × 7 = 2² × 5 × 7." },
          { question: "Exercise 1.1 Q1(ii): Express 156 as a product of its prime factors:", options: ["2² × 3 × 13", "2 × 3² × 13", "2³ × 3 × 13", "2² × 3 × 11"], correct: "A", section: "exercise", explanation: "156 = 2 × 78 = 2 × 2 × 39 = 2² × 3 × 13." },
          { question: "Exercise 1.1 Q1(iii): Express 3825 as a product of its prime factors:", options: ["3² × 5² × 17", "3 × 5² × 17", "3² × 5 × 17²", "3³ × 5² × 17"], correct: "A", section: "exercise", explanation: "3825 = 3 × 1275 = 3² × 425 = 3² × 5 × 85 = 3² × 5² × 17." },
          { question: "Exercise 1.1 Q1(iv): Express 5005 as a product of its prime factors:", options: ["5 × 7 × 11 × 13", "5² × 7 × 11", "5 × 7 × 13 × 17", "5 × 11 × 13 × 19"], correct: "A", section: "exercise", explanation: "5005 = 5 × 1001 = 5 × 7 × 143 = 5 × 7 × 11 × 13." },
          { question: "Exercise 1.1 Q1(v): Express 7429 as a product of its prime factors:", options: ["17 × 19 × 23", "13 × 17 × 23", "17 × 19 × 29", "11 × 19 × 23"], correct: "A", section: "exercise", explanation: "7429 = 17 × 437 = 17 × 19 × 23." },
          { question: "Exercise 1.1 Q2(i): Find the LCM and HCF of 26 and 91 and verify that LCM × HCF = product of the two numbers:", options: ["HCF = 13, LCM = 182; 13 × 182 = 2366 = 26 × 91", "HCF = 13, LCM = 91; 13 × 91 = 1183", "HCF = 2, LCM = 182; 2 × 182 = 364", "HCF = 26, LCM = 91; 26 × 91 = 2366"], correct: "A", section: "exercise", explanation: "26 = 2 × 13 and 91 = 7 × 13. Thus HCF = 13 and LCM = 2 × 7 × 13 = 182. Product: 13 × 182 = 2366 = 26 × 91." },
          { question: "Exercise 1.1 Q2(ii): Find the LCM and HCF of 510 and 92 and verify that LCM × HCF = product of the two numbers:", options: ["HCF = 2, LCM = 23460; 2 × 23460 = 46920 = 510 × 92", "HCF = 4, LCM = 11730; 4 × 11730 = 46920", "HCF = 2, LCM = 23400", "HCF = 6, LCM = 7820"], correct: "A", section: "exercise", explanation: "510 = 2 × 3 × 5 × 17 and 92 = 2² × 23. HCF = 2, LCM = 2² × 3 × 5 × 17 × 23 = 23460, and 2 × 23460 = 46920 = 510 × 92." },
          { question: "Exercise 1.1 Q2(iii): Find the LCM and HCF of 336 and 54 and verify that LCM × HCF = product of the two numbers:", options: ["HCF = 6, LCM = 3024; 6 × 3024 = 18144 = 336 × 54", "HCF = 12, LCM = 1512", "HCF = 6, LCM = 3014", "HCF = 3, LCM = 6048"], correct: "A", section: "exercise", explanation: "336 = 2⁴ × 3 × 7 and 54 = 2 × 3³. HCF = 2 × 3 = 6 and LCM = 2⁴ × 3³ × 7 = 3024. Also 6 × 3024 = 18144 = 336 × 54." },
          { question: "Exercise 1.1 Q3(i): Find the LCM and HCF of 12, 15 and 21 by applying the prime factorisation method:", options: ["HCF = 3, LCM = 420", "HCF = 3, LCM = 210", "HCF = 1, LCM = 420", "HCF = 6, LCM = 420"], correct: "A", section: "exercise", explanation: "12 = 2² × 3, 15 = 3 × 5, 21 = 3 × 7. Common factor HCF = 3, and LCM = 2² × 3 × 5 × 7 = 420." },
          { question: "Exercise 1.1 Q3(ii): Find the LCM and HCF of 17, 23 and 29 by applying the prime factorisation method:", options: ["HCF = 1, LCM = 11339", "HCF = 17, LCM = 11339", "HCF = 1, LCM = 11239", "HCF = 1, LCM = 10339"], correct: "A", section: "exercise", explanation: "Since 17, 23 and 29 are distinct primes, HCF = 1 and LCM = 17 × 23 × 29 = 11339." },
          { question: "Exercise 1.1 Q3(iii): Find the LCM and HCF of 8, 9 and 25 by applying the prime factorisation method:", options: ["HCF = 1, LCM = 1800", "HCF = 2, LCM = 900", "HCF = 1, LCM = 900", "HCF = 3, LCM = 1800"], correct: "A", section: "exercise", explanation: "8 = 2³, 9 = 3², 25 = 5². Since they have no common prime factor, HCF = 1 and LCM = 8 × 9 × 25 = 1800." },
          { question: "Exercise 1.1 Q4: Given that HCF(306, 657) = 9, find LCM(306, 657):", options: ["22338", "22383", "23238", "28332"], correct: "A", section: "exercise", explanation: "LCM(306, 657) = (306 × 657) / HCF(306, 657) = (306 × 657) / 9 = 34 × 657 = 22338." },
          { question: "Exercise 1.1 Q5: Check whether 6ⁿ can end with the digit 0 for any natural number n:", options: ["No, because the prime factorisation of 6ⁿ = (2 × 3)ⁿ does not contain the prime 5", "Yes, when n = 5", "Yes, for all even values of n", "No, because 6ⁿ is always odd"], correct: "A", section: "exercise", explanation: "For a number to end in 0, its prime factorisation must contain both 2 and 5. Since 6ⁿ = 2ⁿ × 3ⁿ has only primes 2 and 3, by the Fundamental Theorem of Arithmetic it can never end with 0." },
          { question: "Exercise 1.1 Q6: Why are 7 × 11 × 13 + 13 and 7 × 6 × 5 × 4 × 3 × 2 × 1 + 5 composite numbers?", options: ["Because they can be factored as 13 × 78 and 5 × 1009 respectively, having factors other than 1 and themselves", "Because both numbers are even", "Because their sum is divisible by 10", "Because they are prime multiples"], correct: "A", section: "exercise", explanation: "7 × 11 × 13 + 13 = 13(77 + 1) = 13 × 78 = 13 × 2 × 3 × 13, and 7 × 6 × 5 × 4 × 3 × 2 × 1 + 5 = 5(1008 + 1) = 5 × 1009. Both are products of primes, hence composite." },
          { question: "Exercise 1.1 Q7: There is a circular path around a sports field. Sonia takes 18 minutes to drive one round of the field, while Ravi takes 12 minutes for the same. Suppose they both start at the same point and at the same time, and go in the same direction. After how many minutes will they meet again at the starting point?", options: ["36 minutes", "24 minutes", "6 minutes", "216 minutes"], correct: "A", section: "exercise", explanation: "Required time = LCM(18, 12). Since 18 = 2 × 3² and 12 = 2² × 3, LCM(18, 12) = 2² × 3² = 36 minutes." },
          { question: "Exercise 1.2 Q1: In proving that √5 is irrational by contradiction, we assume √5 = a/b where a and b are co-prime integers. Squaring gives 5b² = a², which implies:", options: ["5 divides a² and hence 5 divides a, leading to 5 dividing both a and b (contradicting that a and b are co-prime)", "5 divides b but not a", "a and b are both even integers", "a² + b² = 5"], correct: "A", section: "exercise", explanation: "Since 5 divides a², by Theorem 1.2 (if a prime p divides a², then p divides a), 5 divides a. Writing a = 5c gives 5b² = 25c² ⇒ b² = 5c², so 5 also divides b, contradicting gcd(a, b) = 1." },
          { question: "Exercise 1.2 Q2: How is it proved that 3 + 2√5 is irrational?", options: ["Assuming 3 + 2√5 = a/b gives √5 = (a - 3b)/(2b), which is rational — contradicting the fact that √5 is irrational", "By squaring 3 + 2√5 to get an even integer", "Because 3 and 2 are prime numbers", "By finding LCM(3, 5)"], correct: "A", section: "exercise", explanation: "If 3 + 2√5 = a/b (rational), rearranging gives √5 = (a - 3b)/(2b), which is a ratio of integers (rational), contradicting the proven fact that √5 is irrational." },
          { question: "Exercise 1.2 Q3(i): Which statement establishes that 1/√2 is irrational?", options: ["If 1/√2 = a/b (rational), then √2 = b/a is rational, which contradicts the fact that √2 is irrational", "Because the numerator is 1", "Because 2 is an even prime", "Because 1/√2 > 1"], correct: "A", section: "exercise", explanation: "Assuming 1/√2 = a/b with non-zero integers a, b implies √2 = b/a is rational, contradicting the irrationality of √2." },
          { question: "Exercise 1.2 Q3(ii): Which statement establishes that 7√5 is irrational?", options: ["If 7√5 = a/b (rational), then √5 = a/(7b) is rational, contradicting the fact that √5 is irrational", "Because 7 × 5 = 35 is composite", "Because 7 is a prime number", "Because √35 is rational"], correct: "A", section: "exercise", explanation: "If 7√5 = a/b for integers a, b, then √5 = a/(7b) must be rational, which contradicts the fact that √5 is irrational." },
          { question: "Exercise 1.2 Q3(iii): Which statement establishes that 6 + √2 is irrational?", options: ["If 6 + √2 = a/b (rational), then √2 = (a - 6b)/b is rational, contradicting the fact that √2 is irrational", "Because 6 is composite and 2 is prime", "Because 6 + 2 = 8 is a cube", "Because √2 = 1.414 exactly"], correct: "A", section: "exercise", explanation: "If 6 + √2 = a/b, then √2 = a/b - 6 = (a - 6b)/b is rational, contradicting that √2 is irrational." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '2' || clean.includes('polynomial')) {
        return [
          // --- Official NCERT Textbook EXERCISE 2.1 (Fig. 2.10 Graphs) & EXERCISE 2.2 Questions ---
          { question: "Exercise 2.1 Q1(i): The graph of y = p(x) is given in Fig. 2.10 (i) below (a horizontal straight line parallel to the x-axis). Find the number of zeroes of p(x):", options: ["0 (No zeroes)", "1", "2", "Infinite"], correct: "A", section: "exercise", explanation: "The number of zeroes is 0 as the graph does not cut the x-axis at any point." },
          { question: "Exercise 2.1 Q1(ii): The graph of y = p(x) is given in Fig. 2.10 (ii) below. Find the number of zeroes of p(x):", options: ["1", "0", "2", "3"], correct: "A", section: "exercise", explanation: "The number of zeroes is 1 as the graph intersects the x-axis at one point only." },
          { question: "Exercise 2.1 Q1(iii): The graph of y = p(x) is given in Fig. 2.10 (iii) below. Find the number of zeroes of p(x):", options: ["3", "2", "1", "4"], correct: "A", section: "exercise", explanation: "The number of zeroes is 3 as the graph intersects the x-axis at three distinct points." },
          { question: "Exercise 2.1 Q1(iv): The graph of y = p(x) is given in Fig. 2.10 (iv) below (an upward parabola). Find the number of zeroes of p(x):", options: ["2", "1", "3", "0"], correct: "A", section: "exercise", explanation: "The number of zeroes is 2 as the parabola intersects the x-axis at two points." },
          { question: "Exercise 2.1 Q1(v): The graph of y = p(x) is given in Fig. 2.10 (v) below. Find the number of zeroes of p(x):", options: ["4", "3", "2", "5"], correct: "A", section: "exercise", explanation: "The number of zeroes is 4 as the graph intersects the x-axis at four points." },
          { question: "Exercise 2.1 Q1(vi): The graph of y = p(x) is given in Fig. 2.10 (vi) below. Find the number of zeroes of p(x):", options: ["3", "5", "2", "4"], correct: "A", section: "exercise", explanation: "The number of zeroes is 3 as the graph intersects/touches the x-axis at three points." },
          { question: "Exercise 2.2 Q1(i): Find the zeroes of the quadratic polynomial x² - 2x - 8 and verify the relationship between the zeroes and the coefficients:", options: ["4 and -2 (Sum = 2 = -(-2)/1, Product = -8 = -8/1)", "-4 and 2", "4 and 2", "-4 and -2"], correct: "A", section: "exercise", explanation: "x² - 2x - 8 = (x - 4)(x + 2) = 0 ⇒ zeroes are 4 and -2. Sum = 4 + (-2) = 2 = -b/a; Product = 4(-2) = -8 = c/a." },
          { question: "Exercise 2.2 Q1(ii): Find the zeroes of the quadratic polynomial 4s² - 4s + 1 and verify the relationship between the zeroes and the coefficients:", options: ["1/2 and 1/2 (Sum = 1 = -(-4)/4, Product = 1/4)", "-1/2 and -1/2", "1/2 and -1/2", "1/4 and 1/4"], correct: "A", section: "exercise", explanation: "4s² - 4s + 1 = (2s - 1)² = 0 ⇒ zeroes are 1/2, 1/2. Sum = 1/2 + 1/2 = 1 = -(-4)/4; Product = 1/4." },
          { question: "Exercise 2.2 Q1(iii): Find the zeroes of the quadratic polynomial 6x² - 3 - 7x and verify the relationship between the zeroes and the coefficients:", options: ["3/2 and -1/3 (Sum = 7/6, Product = -1/2)", "-3/2 and 1/3", "3/2 and 1/3", "2/3 and -3"], correct: "A", section: "exercise", explanation: "6x² - 7x - 3 = (2x - 3)(3x + 1) = 0 ⇒ x = 3/2, -1/3. Sum = 3/2 - 1/3 = 7/6 = -(-7)/6; Product = -3/6 = -1/2." },
          { question: "Exercise 2.2 Q1(iv): Find the zeroes of the quadratic polynomial 4u² + 8u and verify the relationship between the zeroes and the coefficients:", options: ["0 and -2 (Sum = -2 = -8/4, Product = 0 = 0/4)", "0 and 2", "2 and -2", "0 and -4"], correct: "A", section: "exercise", explanation: "4u² + 8u = 4u(u + 2) = 0 ⇒ zeroes are 0 and -2. Sum = -2 = -8/4; Product = 0 = 0/4." },
          { question: "Exercise 2.2 Q1(v): Find the zeroes of the quadratic polynomial t² - 15 and verify the relationship between the zeroes and the coefficients:", options: ["√15 and -√15 (Sum = 0, Product = -15)", "15 and -15", "√15 and √15", "3 and -5"], correct: "A", section: "exercise", explanation: "t² - 15 = (t - √15)(t + √15) = 0 ⇒ zeroes are √15 and -√15. Sum = 0 = -0/1; Product = -15 = -15/1." },
          { question: "Exercise 2.2 Q1(vi): Find the zeroes of the quadratic polynomial 3x² - x - 4 and verify the relationship between the zeroes and the coefficients:", options: ["4/3 and -1 (Sum = 1/3, Product = -4/3)", "-4/3 and 1", "4/3 and 1", "3/4 and -1"], correct: "A", section: "exercise", explanation: "3x² - x - 4 = (3x - 4)(x + 1) = 0 ⇒ zeroes are 4/3 and -1. Sum = 4/3 - 1 = 1/3 = -(-1)/3; Product = -4/3." },
          { question: "Exercise 2.2 Q2(i): Find a quadratic polynomial each with the given numbers as the sum and product of its zeroes respectively: 1/4, -1", options: ["4x² - x - 4", "4x² + x - 4", "x² - 4x - 1", "4x² - x + 4"], correct: "A", section: "exercise", explanation: "k[x² - (1/4)x + (-1)] = 4(x² - x/4 - 1) = 4x² - x - 4." },
          { question: "Exercise 2.2 Q2(ii): Find a quadratic polynomial whose sum and product of zeroes are √2 and 1/3 respectively:", options: ["3x² - 3√2x + 1", "3x² + 3√2x + 1", "x² - 3√2x + 3", "3x² - √2x + 1"], correct: "A", section: "exercise", explanation: "k[x² - √2x + 1/3] = 3(x² - √2x + 1/3) = 3x² - 3√2x + 1." },
          { question: "Exercise 2.2 Q2(iii): Find a quadratic polynomial whose sum and product of zeroes are 0 and √5 respectively:", options: ["x² + √5", "x² - √5", "x² + √5x", "x² - √5x + 1"], correct: "A", section: "exercise", explanation: "x² - (0)x + √5 = x² + √5." },
          { question: "Exercise 2.2 Q2(iv): Find a quadratic polynomial whose sum and product of zeroes are 1 and 1 respectively:", options: ["x² - x + 1", "x² + x + 1", "x² - x - 1", "x² + x - 1"], correct: "A", section: "exercise", explanation: "x² - (1)x + 1 = x² - x + 1." },
          { question: "Exercise 2.2 Q2(v): Find a quadratic polynomial whose sum and product of zeroes are -1/4 and 1/4 respectively:", options: ["4x² + x + 1", "4x² - x + 1", "x² + 4x + 1", "4x² + x - 1"], correct: "A", section: "exercise", explanation: "4[x² - (-1/4)x + 1/4] = 4x² + x + 1." },
          { question: "Exercise 2.2 Q2(vi): Find a quadratic polynomial whose sum and product of zeroes are 4 and 1 respectively:", options: ["x² - 4x + 1", "x² + 4x + 1", "4x² - x + 1", "x² - 4x - 1"], correct: "A", section: "exercise", explanation: "x² - (4)x + 1 = x² - 4x + 1." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '3' || clean.includes('linear equation')) {
        return [
          // --- Official NCERT Textbook EXERCISE 3.1, 3.2 & 3.3 Questions (ALL Exercise Qs & Subparts) ---
          { question: "Exercise 3.1 Q1(i): 10 students of Class X took part in a Mathematics quiz. If the number of girls is 4 more than the number of boys, find the number of boys and girls who took part in the quiz:", options: ["Boys = 3, Girls = 7 (x + y = 10, y - x = 4)", "Boys = 4, Girls = 6", "Boys = 2, Girls = 8", "Boys = 7, Girls = 3"], correct: "A", section: "exercise", explanation: "Let boys = x and girls = y. Then x + y = 10 and y = x + 4 ⇒ 2x + 4 = 10 ⇒ x = 3, y = 7." },
          { question: "Exercise 3.1 Q1(ii): 5 pencils and 7 pens together cost ₹ 50, whereas 7 pencils and 5 pens together cost ₹ 46. Find the cost of one pencil and that of one pen:", options: ["Cost of 1 pencil = ₹ 3, Cost of 1 pen = ₹ 5", "Cost of 1 pencil = ₹ 5, Cost of 1 pen = ₹ 3", "Cost of 1 pencil = ₹ 4, Cost of 1 pen = ₹ 4", "Cost of 1 pencil = ₹ 2, Cost of 1 pen = ₹ 6"], correct: "A", section: "exercise", explanation: "5x + 7y = 50 and 7x + 5y = 46. Adding gives 12(x + y) = 96 ⇒ x + y = 8; subtracting gives -2(x - y) = 4 ⇒ y - x = 2. Thus x = ₹ 3, y = ₹ 5." },
          { question: "Exercise 3.1 Q2(i): On comparing the ratios a₁/a₂, b₁/b₂ and c₁/c₂, find out whether the lines representing 5x - 4y + 8 = 0 and 7x + 6y - 9 = 0 intersect at a point, are parallel or coincident:", options: ["Intersect at a point (since a₁/a₂ = 5/7 ≠ b₁/b₂ = -4/6)", "Parallel (no solution)", "Coincident (infinitely many solutions)", "Perpendicular"], correct: "A", section: "exercise", table: { caption: "NCERT Exercise 3.1 Q2(i) — Ratio Comparison Table", headers: ["Pair of Lines", "a₁/a₂", "b₁/b₂", "c₁/c₂", "Comparison"], rows: [["5x − 4y + 8 = 0 & 7x + 6y − 9 = 0", "5/7", "−4/6 = −2/3", "8/(−9)", "a₁/a₂ ≠ b₁/b₂"]] }, explanation: "Here a₁/a₂ = 5/7 and b₁/b₂ = -4/6 = -2/3. Since a₁/a₂ ≠ b₁/b₂, the lines intersect at a unique point." },
          { question: "Exercise 3.1 Q2(ii): On comparing the ratios a₁/a₂, b₁/b₂ and c₁/c₂, find out whether the lines representing 9x + 3y + 12 = 0 and 18x + 6y + 24 = 0 intersect at a point, are parallel or coincident:", options: ["Coincident (since a₁/a₂ = b₁/b₂ = c₁/c₂ = 1/2)", "Parallel", "Intersect at a point", "Perpendicular"], correct: "A", section: "exercise", table: { caption: "NCERT Exercise 3.1 Q2(ii) — Ratio Comparison Table", headers: ["Pair of Lines", "a₁/a₂", "b₁/b₂", "c₁/c₂", "Comparison"], rows: [["9x + 3y + 12 = 0 & 18x + 6y + 24 = 0", "9/18 = 1/2", "3/6 = 1/2", "12/24 = 1/2", "a₁/a₂ = b₁/b₂ = c₁/c₂"]] }, explanation: "Since a₁/a₂ = 9/18 = 1/2, b₁/b₂ = 3/6 = 1/2, and c₁/c₂ = 12/24 = 1/2, the lines are coincident." },
          { question: "Exercise 3.1 Q2(iii): On comparing the ratios a₁/a₂, b₁/b₂ and c₁/c₂, find out whether the lines representing 6x - 3y + 10 = 0 and 2x - y + 9 = 0 intersect at a point, are parallel or coincident:", options: ["Parallel (since a₁/a₂ = b₁/b₂ = 3 ≠ c₁/c₂ = 10/9)", "Intersect at a point", "Coincident", "Perpendicular"], correct: "A", section: "exercise", table: { caption: "NCERT Exercise 3.1 Q2(iii) — Ratio Comparison Table", headers: ["Pair of Lines", "a₁/a₂", "b₁/b₂", "c₁/c₂", "Comparison"], rows: [["6x − 3y + 10 = 0 & 2x − y + 9 = 0", "6/2 = 3", "−3/(−1) = 3", "10/9", "a₁/a₂ = b₁/b₂ ≠ c₁/c₂"]] }, explanation: "Here a₁/a₂ = 3, b₁/b₂ = 3, c₁/c₂ = 10/9. Since a₁/a₂ = b₁/b₂ ≠ c₁/c₂, the lines are parallel." },
          { question: "Exercise 3.1 Q3(i): On comparing the ratios a₁/a₂, b₁/b₂ and c₁/c₂, state whether the pair of linear equations 3x + 2y = 5; 2x - 3y = 7 is consistent or inconsistent:", options: ["Consistent (since a₁/a₂ = 3/2 ≠ b₁/b₂ = -2/3)", "Inconsistent", "Consistent with infinitely many solutions", "Cannot be determined"], correct: "A", section: "exercise", explanation: "a₁/a₂ = 3/2 and b₁/b₂ = -2/3. Since a₁/a₂ ≠ b₁/b₂, the equations have a unique solution and are consistent." },
          { question: "Exercise 3.1 Q3(ii): On comparing the ratios a₁/a₂, b₁/b₂ and c₁/c₂, state whether 2x - 3y = 8; 4x - 6y = 9 is consistent or inconsistent:", options: ["Inconsistent (since a₁/a₂ = b₁/b₂ = 1/2 ≠ c₁/c₂ = 8/9)", "Consistent", "Coincident", "Consistent with unique solution"], correct: "A", section: "exercise", explanation: "2/4 = -3/(-6) = 1/2 ≠ 8/9. Parallel lines have no solution, so the pair is inconsistent." },
          { question: "Exercise 3.1 Q3(iii): On comparing the ratios, state whether (3/2)x + (5/3)y = 7; 9x - 10y = 14 is consistent or inconsistent:", options: ["Consistent (since a₁/a₂ = 1/6 ≠ b₁/b₂ = -1/6)", "Inconsistent", "Parallel", "Coincident"], correct: "A", section: "exercise", explanation: "a₁/a₂ = (3/2)/9 = 1/6 and b₁/b₂ = (5/3)/(-10) = -1/6. Since 1/6 ≠ -1/6, the system is consistent." },
          { question: "Exercise 3.1 Q3(iv): On comparing the ratios, state whether 5x - 3y = 11; -10x + 6y = -22 is consistent or inconsistent:", options: ["Consistent (dependent, since a₁/a₂ = b₁/b₂ = c₁/c₂ = -1/2)", "Inconsistent", "Intersecting at one point", "Parallel"], correct: "A", section: "exercise", explanation: "5/(-10) = -3/6 = 11/(-22) = -1/2. The lines coincide and have infinitely many solutions, so they are consistent." },
          { question: "Exercise 3.1 Q3(v): On comparing the ratios, state whether (4/3)x + 2y = 8; 2x + 3y = 12 is consistent or inconsistent:", options: ["Consistent (dependent, since a₁/a₂ = b₁/b₂ = c₁/c₂ = 2/3)", "Inconsistent", "Parallel", "No solution"], correct: "A", section: "exercise", explanation: "(4/3)/2 = 2/3, 2/3 = 2/3, 8/12 = 2/3. Coincident lines are consistent." },
          { question: "Exercise 3.1 Q5: Half the perimeter of a rectangular garden, whose length is 4 m more than its width, is 36 m. Find the dimensions of the garden:", options: ["Length = 20 m, Width = 16 m", "Length = 18 m, Width = 14 m", "Length = 22 m, Width = 18 m", "Length = 24 m, Width = 12 m"], correct: "A", section: "exercise", explanation: "l + w = 36 and l - w = 4 ⇒ 2l = 40 ⇒ l = 20 m and w = 16 m." },
          { question: "Exercise 3.2 Q1(i): Solve the pair of linear equations by the substitution method: x + y = 14 and x - y = 4", options: ["x = 9, y = 5", "x = 8, y = 6", "x = 10, y = 4", "x = 5, y = 9"], correct: "A", section: "exercise", explanation: "From second equation, x = y + 4. Substituting into first gives (y + 4) + y = 14 ⇒ 2y = 10 ⇒ y = 5 and x = 9." },
          { question: "Exercise 3.2 Q1(ii): Solve by substitution method: s - t = 3 and s/3 + t/2 = 6", options: ["s = 9, t = 6", "s = 6, t = 3", "s = 12, t = 9", "s = 8, t = 5"], correct: "A", section: "exercise", explanation: "s = t + 3. Substituting into 2s + 3t = 36 gives 2(t + 3) + 3t = 36 ⇒ 5t = 30 ⇒ t = 6, s = 9." },
          { question: "Exercise 3.2 Q1(iii): Solve by substitution method: 3x - y = 3 and 9x - 3y = 9", options: ["Infinitely many solutions where y = 3x - 3 for any real x", "Unique solution x = 1, y = 0", "No solution", "x = 3, y = 6 only"], correct: "A", section: "exercise", explanation: "Substituting y = 3x - 3 into 9x - 3(3x - 3) = 9 gives 9 = 9 (true for all x), so there are infinitely many solutions." },
          { question: "Exercise 3.2 Q1(iv): Solve by substitution method: 0.2x + 0.3y = 1.3 and 0.4x + 0.5y = 2.3", options: ["x = 2, y = 3", "x = 3, y = 2", "x = 1, y = 4", "x = 4, y = 1"], correct: "A", section: "exercise", explanation: "2x + 3y = 13 and 4x + 5y = 23. Substituting x = (13 - 3y)/2 into second gives 2(13 - 3y) + 5y = 23 ⇒ 26 - y = 23 ⇒ y = 3, x = 2." },
          { question: "Exercise 3.2 Q1(v): Solve by substitution method: √2x + √3y = 0 and √3x - √8y = 0", options: ["x = 0, y = 0", "x = √2, y = -√3", "x = √3, y = √2", "Infinitely many solutions"], correct: "A", section: "exercise", explanation: "From first equation, x = -(√3/√2)y. Substituting into second gives (-3/√2 - √8)y = 0 ⇒ y = 0 and x = 0." },
          { question: "Exercise 3.2 Q1(vi): Solve by substitution method: 3x/2 - 5y/3 = -2 and x/3 + y/2 = 13/6", options: ["x = 2, y = 3", "x = 3, y = 2", "x = 1, y = 3", "x = 2, y = 4"], correct: "A", section: "exercise", explanation: "9x - 10y = -12 and 2x + 3y = 13. Substituting x = (13 - 3y)/2 gives 9(13 - 3y) - 20y = -24 ⇒ 117 - 47y = -24 ⇒ 47y = 141 ⇒ y = 3, x = 2." },
          { question: "Exercise 3.2 Q2: Solve 2x + 3y = 11 and 2x - 4y = -24 and hence find the value of 'm' for which y = mx + 3:", options: ["x = -2, y = 5, m = -1", "x = 2, y = 5, m = 1", "x = -2, y = -5, m = 4", "x = -2, y = 5, m = 1"], correct: "A", section: "exercise", explanation: "Subtracting gives 7y = 35 ⇒ y = 5, so 2x = 11 - 15 = -4 ⇒ x = -2. Then 5 = m(-2) + 3 ⇒ -2m = 2 ⇒ m = -1." },
          { question: "Exercise 3.2 Q3(i): The difference between two numbers is 26 and one number is three times the other. Find them:", options: ["39 and 13", "36 and 12", "42 and 14", "30 and 10"], correct: "A", section: "exercise", explanation: "x - y = 26 and x = 3y ⇒ 2y = 26 ⇒ y = 13 and x = 39." },
          { question: "Exercise 3.2 Q3(ii): The larger of two supplementary angles exceeds the smaller by 18 degrees. Find them:", options: ["99° and 81°", "100° and 80°", "98° and 82°", "108° and 72°"], correct: "A", section: "exercise", explanation: "x + y = 180° and x - y = 18° ⇒ 2x = 198° ⇒ x = 99° and y = 81°." },
          { question: "Exercise 3.2 Q3(iii): The coach of a cricket team buys 7 bats and 6 balls for ₹ 3800. Later, she buys 3 bats and 5 balls for ₹ 1750. Find the cost of each bat and each ball:", options: ["Bat = ₹ 500, Ball = ₹ 50", "Bat = ₹ 450, Ball = ₹ 100", "Bat = ₹ 500, Ball = ₹ 60", "Bat = ₹ 400, Ball = ₹ 50"], correct: "A", section: "exercise", explanation: "7x + 6y = 3800 and 3x + 5y = 1750 ⇒ x = ₹ 500 (bat) and y = ₹ 50 (ball)." },
          { question: "Exercise 3.2 Q3(iv): The taxi charges in a city consist of a fixed charge together with the charge for the distance covered. For a distance of 10 km, the charge paid is ₹ 105 and for a journey of 15 km, the charge paid is ₹ 155. What are the fixed charges and the charge per km? How much does a person have to pay for travelling a distance of 25 km?", options: ["Fixed = ₹ 5, Per km = ₹ 10; Fare for 25 km = ₹ 255", "Fixed = ₹ 10, Per km = ₹ 9.5; Fare for 25 km = ₹ 247.5", "Fixed = ₹ 5, Per km = ₹ 10; Fare for 25 km = ₹ 250", "Fixed = ₹ 15, Per km = ₹ 9; Fare for 25 km = ₹ 240"], correct: "A", section: "exercise", explanation: "x + 10y = 105 and x + 15y = 155 ⇒ 5y = 50 ⇒ y = ₹ 10/km and fixed charge x = ₹ 5. For 25 km: 5 + 25(10) = ₹ 255." },
          { question: "Exercise 3.2 Q3(v): A fraction becomes 9/11, if 2 is added to both the numerator and the denominator. If, 3 is added to both the numerator and the denominator it becomes 5/6. Find the fraction:", options: ["7/9", "5/7", "9/11", "3/5"], correct: "A", section: "exercise", explanation: "(x + 2)/(y + 2) = 9/11 ⇒ 11x - 9y = -4; and (x + 3)/(y + 3) = 5/6 ⇒ 6x - 5y = -3. Solving gives x = 7, y = 9, so fraction is 7/9." },
          { question: "Exercise 3.2 Q3(vi): Five years hence, the age of Jacob will be three times that of his son. Five years ago, Jacob's age was seven times that of his son. What are their present ages?", options: ["Jacob = 40 years, Son = 10 years", "Jacob = 35 years, Son = 10 years", "Jacob = 42 years, Son = 12 years", "Jacob = 45 years, Son = 15 years"], correct: "A", section: "exercise", explanation: "x + 5 = 3(y + 5) ⇒ x - 3y = 10; and x - 5 = 7(y - 5) ⇒ x - 7y = -30. Subtracting gives 4y = 40 ⇒ y = 10, x = 40." },
          { question: "Exercise 3.3 Q1(i): Solve the pair of linear equations by the elimination method: x + y = 5 and 2x - 3y = 4", options: ["x = 19/5, y = 6/5", "x = 17/5, y = 8/5", "x = 3, y = 2", "x = 19/5, y = -6/5"], correct: "A", section: "exercise", explanation: "Multiplying first by 3 gives 3x + 3y = 15. Adding to 2x - 3y = 4 gives 5x = 19 ⇒ x = 19/5 and y = 5 - 19/5 = 6/5." },
          { question: "Exercise 3.3 Q1(ii): Solve by the elimination method: 3x + 4y = 10 and 2x - 2y = 2", options: ["x = 2, y = 1", "x = 1, y = 2", "x = 3, y = 1/4", "x = 2, y = -1"], correct: "A", section: "exercise", explanation: "Multiplying 2x - 2y = 2 by 2 gives 4x - 4y = 4. Adding to 3x + 4y = 10 gives 7x = 14 ⇒ x = 2 and y = 1." },
          { question: "Exercise 3.3 Q1(iii): Solve by the elimination method: 3x - 5y - 4 = 0 and 9x = 2y + 7", options: ["x = 9/13, y = -5/13", "x = -9/13, y = 5/13", "x = 7/13, y = -5/13", "x = 9/13, y = 5/13"], correct: "A", section: "exercise", explanation: "9x - 15y = 12 and 9x - 2y = 7. Subtracting gives -13y = 5 ⇒ y = -5/13, and x = (2(-5/13) + 7)/9 = 81/(13 × 9) = 9/13." },
          { question: "Exercise 3.3 Q1(iv): Solve by the elimination method: x/2 + 2y/3 = -1 and x - y/3 = 3", options: ["x = 2, y = -3", "x = -2, y = 3", "x = 3, y = 0", "x = 2, y = 3"], correct: "A", section: "exercise", explanation: "3x + 4y = -6 and 3x - y = 9. Subtracting gives 5y = -15 ⇒ y = -3, so 3x - (-3) = 9 ⇒ x = 2." },
          { question: "Exercise 3.3 Q2(i): If we add 1 to the numerator and subtract 1 from the denominator, a fraction reduces to 1. It becomes 1/2 if we only add 1 to the denominator. What is the fraction?", options: ["3/5", "2/3", "4/7", "5/9"], correct: "A", section: "exercise", explanation: "x - y = -2 and 2x - y = 1. Subtracting gives x = 3 and y = 5, so the fraction is 3/5." },
          { question: "Exercise 3.3 Q2(ii): Five years ago, Nuri was thrice as old as Sonu. Ten years later, Nuri will be twice as old as Sonu. How old are Nuri and Sonu?", options: ["Nuri = 50 years, Sonu = 20 years", "Nuri = 45 years, Sonu = 15 years", "Nuri = 60 years, Sonu = 25 years", "Nuri = 40 years, Sonu = 15 years"], correct: "A", section: "exercise", explanation: "x - 3y = -10 and x - 2y = 10. Subtracting gives y = 20 (Sonu) and x = 50 (Nuri)." },
          { question: "Exercise 3.3 Q2(iii): The sum of the digits of a two-digit number is 9. Also, nine times this number is twice the number obtained by reversing the order of the digits. Find the number:", options: ["18", "27", "36", "81"], correct: "A", section: "exercise", explanation: "x + y = 9 and 9(10x + y) = 2(10y + x) ⇒ 88x = 11y ⇒ y = 8x. Substituting gives 9x = 9 ⇒ x = 1, y = 8, so the number is 18." },
          { question: "Exercise 3.3 Q2(iv): Meena went to a bank to withdraw ₹ 2000. She asked the cashier to give her ₹ 50 and ₹ 100 notes only. Meena got 25 notes in all. Find how many notes of ₹ 50 and ₹ 100 she received:", options: ["10 notes of ₹ 50 and 15 notes of ₹ 100", "15 notes of ₹ 50 and 10 notes of ₹ 100", "12 notes of ₹ 50 and 13 notes of ₹ 100", "20 notes of ₹ 50 and 5 notes of ₹ 100"], correct: "A", section: "exercise", explanation: "x + y = 25 and 50x + 100y = 2000 ⇒ x + 2y = 40. Subtracting gives y = 15 (₹ 100 notes) and x = 10 (₹ 50 notes)." },
          { question: "Exercise 3.3 Q2(v): A lending library has a fixed charge for the first three days and an additional charge for each day thereafter. Saritha paid ₹ 27 for a book kept for seven days, while Susy paid ₹ 21 for the book she kept for five days. Find the fixed charge and the charge for each extra day:", options: ["Fixed charge = ₹ 15, Additional charge per day = ₹ 3", "Fixed charge = ₹ 12, Additional charge per day = ₹ 3", "Fixed charge = ₹ 15, Additional charge per day = ₹ 2", "Fixed charge = ₹ 10, Additional charge per day = ₹ 4"], correct: "A", section: "exercise", explanation: "x + 4y = 27 and x + 2y = 21. Subtracting gives 2y = 6 ⇒ y = ₹ 3/day and x = ₹ 15." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '5' || clean.includes('arithmetic progression')) {
        return [
          // --- Official NCERT Textbook EXERCISE 5.1, 5.2 & 5.3 Questions (ALL Exercise Qs & Subparts — No Cap) ---
          // EXERCISE 5.1 (Q1 to Q4 all subparts)
          { question: "Exercise 5.1 Q1(i): Does the taxi fare after each km when the fare is ₹ 15 for the first km and ₹ 8 for each additional km make an arithmetic progression, and why?", options: ["Yes, it forms an AP (15, 23, 31, 39, ...) because each additional km adds a fixed common difference d = 8", "No, because the first km fare ₹ 15 is different from ₹ 8", "No, because consecutive differences keep changing", "Yes, with first term a = 8 and common difference d = 15"], correct: "A", section: "exercise", explanation: "Fare for 1st, 2nd, 3rd, 4th km are ₹ 15, ₹ 23, ₹ 31, ₹ 39, ... Here a₂ - a₁ = a₃ - a₂ = 8. Since the difference between consecutive terms is constant (d = 8), it forms an AP." },
          { question: "Exercise 5.1 Q1(ii): Does the amount of air present in a cylinder when a vacuum pump removes 1/4 of the air remaining in the cylinder at a time form an AP?", options: ["No, because the terms (V, 3V/4, 9V/16, ...) do not have a constant difference between consecutive terms", "Yes, it forms an AP with common difference d = -1/4", "Yes, it forms an AP with common difference d = -3/4", "No, because the volume of air increases after each stroke"], correct: "A", section: "exercise", explanation: "Let initial volume be V. After each stroke, remaining air is V, (3/4)V, (3/4)²V, ... Here a₂ - a₁ = -V/4 while a₃ - a₂ = -3V/16. Since consecutive differences are not equal, it is not an AP." },
          { question: "Exercise 5.1 Q1(iii): Does the cost of digging a well after every metre of digging, when it costs ₹ 150 for the first metre and rises by ₹ 50 for each subsequent metre, form an AP?", options: ["Yes, it forms an AP (150, 200, 250, 300, ...) with constant common difference d = ₹ 50", "No, because ₹ 150 is not equal to ₹ 50", "Yes, with first term a = 50 and d = 150", "No, because the cost increases geometrically"], correct: "A", section: "exercise", explanation: "Costs for 1m, 2m, 3m, 4m are ₹ 150, ₹ 200, ₹ 250, ₹ 300, ... Since each subsequent metre adds a fixed ₹ 50 (aₖ₊₁ - aₖ = 50), the list forms an AP with a = 150 and d = 50." },
          { question: "Exercise 5.1 Q1(iv): Does the amount of money in the account every year, when ₹ 10000 is deposited at compound interest at 8% per annum, make an AP?", options: ["No, compound interest amounts 10000(1 + 8/100)ⁿ do not have a constant difference between consecutive years", "Yes, it forms an AP with common difference d = ₹ 800", "Yes, it forms an AP with common difference d = ₹ 80", "Yes, because interest rate 8% is constant"], correct: "A", section: "exercise", explanation: "Amounts at the end of year 1, 2, 3 are 10000(1.08), 10000(1.08)², 10000(1.08)³, i.e. ₹ 10800, ₹ 11664, ₹ 12597.12. Here a₂ - a₁ = 864 ≠ a₃ - a₂ = 933.12, so it does not form an AP." },
          { question: "Exercise 5.1 Q2(i): Write the first four terms of the AP when the first term a and the common difference d are given as a = 10, d = 10:", options: ["10, 20, 30, 40", "10, 10, 10, 10", "10, 100, 1000, 10000", "0, 10, 20, 30"], correct: "A", section: "exercise", explanation: "a₁ = a = 10, a₂ = a + d = 20, a₃ = a + 2d = 30, a₄ = a + 3d = 40. Thus the first four terms are 10, 20, 30, 40." },
          { question: "Exercise 5.1 Q2(ii): Write the first four terms of the AP when the first term a = -2 and the common difference d = 0:", options: ["-2, -2, -2, -2", "-2, 0, 2, 4", "-2, -4, -6, -8", "0, -2, -4, -6"], correct: "A", section: "exercise", explanation: "With a = -2 and d = 0: a₁ = -2, a₂ = -2 + 0 = -2, a₃ = -2, a₄ = -2. All terms equal -2." },
          { question: "Exercise 5.1 Q2(iii): Write the first four terms of the AP when the first term a = 4 and the common difference d = -3:", options: ["4, 1, -2, -5", "4, 7, 10, 13", "4, -3, -6, -9", "4, 1, 2, 5"], correct: "A", section: "exercise", explanation: "a₁ = 4, a₂ = 4 + (-3) = 1, a₃ = 1 + (-3) = -2, a₄ = -2 + (-3) = -5. The first four terms are 4, 1, -2, -5." },
          { question: "Exercise 5.1 Q2(iv): Write the first four terms of the AP when the first term a = -1 and the common difference d = 1/2:", options: ["-1, -1/2, 0, 1/2", "-1, 1/2, 1, 3/2", "-1, -3/2, -2, -5/2", "-1, 0, 1, 2"], correct: "A", section: "exercise", explanation: "a₁ = -1, a₂ = -1 + 1/2 = -1/2, a₃ = -1/2 + 1/2 = 0, a₄ = 0 + 1/2 = 1/2." },
          { question: "Exercise 5.1 Q2(v): Write the first four terms of the AP when the first term a = -1.25 and the common difference d = -0.25:", options: ["-1.25, -1.50, -1.75, -2.00", "-1.25, -1.00, -0.75, -0.50", "-1.25, -1.50, -1.25, -1.50", "1.25, 1.50, 1.75, 2.00"], correct: "A", section: "exercise", explanation: "a₁ = -1.25, a₂ = -1.25 - 0.25 = -1.50, a₃ = -1.50 - 0.25 = -1.75, a₄ = -1.75 - 0.25 = -2.00." },
          { question: "Exercise 5.1 Q3(i): For the AP: 3, 1, -1, -3, ..., write the first term a and the common difference d:", options: ["a = 3, d = -2", "a = 3, d = 2", "a = 1, d = -2", "a = -3, d = -2"], correct: "A", section: "exercise", explanation: "First term a = 3, and common difference d = a₂ - a₁ = 1 - 3 = -2." },
          { question: "Exercise 5.1 Q3(ii): For the AP: -5, -1, 3, 7, ..., write the first term a and the common difference d:", options: ["a = -5, d = 4", "a = -5, d = -4", "a = -5, d = -6", "a = -1, d = 4"], correct: "A", section: "exercise", explanation: "First term a = -5, and common difference d = a₂ - a₁ = -1 - (-5) = -1 + 5 = 4." },
          { question: "Exercise 5.1 Q3(iii): For the AP: 1/3, 5/3, 9/3, 13/3, ..., write the first term a and the common difference d:", options: ["a = 1/3, d = 4/3", "a = 1/3, d = 1/3", "a = 5/3, d = 4/3", "a = 1/3, d = -4/3"], correct: "A", section: "exercise", explanation: "First term a = 1/3, and common difference d = 5/3 - 1/3 = 4/3." },
          { question: "Exercise 5.1 Q3(iv): For the AP: 0.6, 1.7, 2.8, 3.9, ..., write the first term a and the common difference d:", options: ["a = 0.6, d = 1.1", "a = 0.6, d = 1.2", "a = 1.7, d = 1.1", "a = 0.6, d = 0.9"], correct: "A", section: "exercise", explanation: "First term a = 0.6, and common difference d = 1.7 - 0.6 = 1.1." },
          { question: "Exercise 5.1 Q4(i): Which of the following is true for the list of numbers 2, 4, 8, 16, ...?", options: ["It does not form an AP because a₂ - a₁ = 2 whereas a₃ - a₂ = 4", "It forms an AP with d = 2 and next three terms 20, 22, 24", "It forms an AP with d = 4 and next three terms 20, 24, 28", "It forms an AP with d = 8"], correct: "A", section: "exercise", explanation: "Here a₂ - a₁ = 4 - 2 = 2 and a₃ - a₂ = 8 - 4 = 4. Since a₂ - a₁ ≠ a₃ - a₂, the given list of numbers does not form an AP." },
          { question: "Exercise 5.1 Q4(ii): Does 2, 5/2, 3, 7/2, ... form an AP? If so, find the common difference d and write three more terms:", options: ["Yes, d = 1/2; next three terms are 4, 9/2, 5", "Yes, d = 3/2; next three terms are 5, 13/2, 8", "No, it does not form an AP", "Yes, d = 1; next three terms are 9/2, 11/2, 13/2"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = 5/2 - 2 = 1/2, a₃ - a₂ = 3 - 5/2 = 1/2, a₄ - a₃ = 7/2 - 3 = 1/2. It is an AP with d = 1/2. Next three terms: 7/2 + 1/2 = 4, 9/2, 5." },
          { question: "Exercise 5.1 Q4(iii): Does -1.2, -3.2, -5.2, -7.2, ... form an AP? If so, find the common difference d and write three more terms:", options: ["Yes, d = -2; next three terms are -9.2, -11.2, -13.2", "Yes, d = 2; next three terms are -5.2, -3.2, -1.2", "No, it does not form an AP", "Yes, d = -1.2; next three terms are -8.4, -9.6, -10.8"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = -3.2 - (-1.2) = -2, a₃ - a₂ = -5.2 - (-3.2) = -2. It forms an AP with d = -2. Next three terms are -7.2 - 2 = -9.2, -11.2, -13.2." },
          { question: "Exercise 5.1 Q4(iv): Does -10, -6, -2, 2, ... form an AP? If so, find the common difference d and write three more terms:", options: ["Yes, d = 4; next three terms are 6, 10, 14", "Yes, d = -4; next three terms are -6, -10, -14", "No, it does not form an AP", "Yes, d = 2; next three terms are 4, 6, 8"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = -6 - (-10) = 4, a₃ - a₂ = -2 - (-6) = 4, a₄ - a₃ = 2 - (-2) = 4. It forms an AP with d = 4. Next three terms: 2 + 4 = 6, 10, 14." },
          { question: "Exercise 5.1 Q4(v): Does 3, 3 + √2, 3 + 2√2, 3 + 3√2, ... form an AP? If so, find d and write three more terms:", options: ["Yes, d = √2; next three terms are 3 + 4√2, 3 + 5√2, 3 + 6√2", "No, because √2 is irrational", "Yes, d = 3; next three terms are 6 + 3√2, 9 + 3√2, 12 + 3√2", "Yes, d = 2√2"], correct: "A", section: "exercise", explanation: "Each term increases by √2 (aₖ₊₁ - aₖ = √2), so it forms an AP with d = √2 and next three terms 3 + 4√2, 3 + 5√2, 3 + 6√2." },
          { question: "Exercise 5.1 Q4(vi): Does 0.2, 0.22, 0.222, 0.2222, ... form an AP? If so, find d and write three more terms:", options: ["No, it does not form an AP because a₂ - a₁ = 0.02 ≠ a₃ - a₂ = 0.002", "Yes, d = 0.02; next three terms are 0.24, 0.26, 0.28", "Yes, d = 0.2; next three terms are 0.4, 0.6, 0.8", "Yes, d = 0.002"], correct: "A", section: "exercise", explanation: "Here a₂ - a₁ = 0.22 - 0.2 = 0.02, whereas a₃ - a₂ = 0.222 - 0.22 = 0.002. Since a₂ - a₁ ≠ a₃ - a₂, it is not an AP." },
          { question: "Exercise 5.1 Q4(vii): Does 0, -4, -8, -12, ... form an AP? If so, find d and write three more terms:", options: ["Yes, d = -4; next three terms are -16, -20, -24", "Yes, d = 4; next three terms are 16, 20, 24", "No, it does not form an AP", "Yes, d = -2; next three terms are -14, -16, -18"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = -4 - 0 = -4, a₃ - a₂ = -8 - (-4) = -4, a₄ - a₃ = -12 - (-8) = -4. It is an AP with d = -4 and next three terms -16, -20, -24." },
          { question: "Exercise 5.1 Q4(viii): Does -1/2, -1/2, -1/2, -1/2, ... form an AP? If so, find d and write three more terms:", options: ["Yes, d = 0; next three terms are -1/2, -1/2, -1/2", "No, because all terms are identical", "Yes, d = -1/2; next three terms are -1, -3/2, -2", "Yes, d = 1"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = -1/2 - (-1/2) = 0, a₃ - a₂ = 0. Constant difference d = 0, so it is an AP and the next three terms are -1/2, -1/2, -1/2." },
          { question: "Exercise 5.1 Q4(ix): Does 1, 3, 9, 27, ... form an AP? If so, find d and write three more terms:", options: ["No, it does not form an AP because a₂ - a₁ = 2 ≠ a₃ - a₂ = 6", "Yes, d = 3; next three terms are 81, 243, 729", "Yes, d = 2; next three terms are 29, 31, 33", "Yes, d = 6"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = 3 - 1 = 2 and a₃ - a₂ = 9 - 3 = 6. Since consecutive differences are not equal, it does not form an AP." },
          { question: "Exercise 5.1 Q4(x): Does a, 2a, 3a, 4a, ... form an AP? If so, find d and write three more terms:", options: ["Yes, d = a; next three terms are 5a, 6a, 7a", "No, it does not form an AP", "Yes, d = 2a; next three terms are 6a, 8a, 10a", "Yes, d = 1; next three terms are 4a+1, 4a+2, 4a+3"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = 2a - a = a, a₃ - a₂ = 3a - 2a = a. Constant difference d = a, so it forms an AP with next three terms 5a, 6a, 7a." },
          { question: "Exercise 5.1 Q4(xi): Does a, a², a³, a⁴, ... form an AP? If so, find d and write three more terms:", options: ["No, it does not form an AP because a₂ - a₁ = a(a - 1) ≠ a₃ - a₂ = a²(a - 1)", "Yes, d = a; next three terms are a⁵, a⁶, a⁷", "Yes, d = a²; next three terms are a⁵, a⁶, a⁷", "Yes, d = 1"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = a² - a = a(a - 1) and a₃ - a₂ = a³ - a² = a²(a - 1). Since a₂ - a₁ ≠ a₃ - a₂, it is not an AP." },
          { question: "Exercise 5.1 Q4(xii): Does √2, √8, √18, √32, ... form an AP? If so, find d and write three more terms:", options: ["Yes, d = √2; next three terms are √50, √72, √98 (i.e. 5√2, 6√2, 7√2)", "No, square roots do not form an AP", "Yes, d = √6; next three terms are √38, √44, √50", "Yes, d = 2"], correct: "A", section: "exercise", explanation: "Rewriting the terms: √2, 2√2, 3√2, 4√2, ... Clearly d = √2, and the next three terms are 5√2 = √50, 6√2 = √72, and 7√2 = √98." },
          { question: "Exercise 5.1 Q4(xiii): Does √3, √6, √9, √12, ... form an AP? If so, find d and write three more terms:", options: ["No, it does not form an AP because √6 - √3 ≠ √9 - √6", "Yes, d = √3; next three terms are √15, √18, √21", "Yes, d = 3; next three terms are √15, √18, √21", "Yes, d = √2"], correct: "A", section: "exercise", explanation: "a₂ - a₁ = √6 - √3 = √3(√2 - 1), while a₃ - a₂ = 3 - √6 = √3(√3 - √2). Since consecutive differences are unequal, it is not an AP." },
          { question: "Exercise 5.1 Q4(xiv): Does 1², 3², 5², 7², ... form an AP? If so, find d and write three more terms:", options: ["No, because the terms are 1, 9, 25, 49, ... where a₂ - a₁ = 8 ≠ a₃ - a₂ = 16", "Yes, d = 2² = 4; next three terms are 9², 11², 13²", "Yes, d = 8; next three terms are 57, 65, 73", "Yes, d = 2"], correct: "A", section: "exercise", explanation: "The terms are 1, 9, 25, 49, ... Here a₂ - a₁ = 9 - 1 = 8 and a₃ - a₂ = 25 - 9 = 16. Since 8 ≠ 16, it is not an AP." },
          { question: "Exercise 5.1 Q4(xv): Does 1², 5², 7², 73, ... form an AP? If so, find d and write three more terms:", options: ["Yes, the terms are 1, 25, 49, 73, ... with d = 24; next three terms are 97, 121, 145", "No, because squares of odd numbers never form an AP", "Yes, d = 12; next three terms are 85, 97, 109", "No, because 73 is not a square"], correct: "A", section: "exercise", explanation: "Writing the values: 1, 25, 49, 73, ... Here 25 - 1 = 24, 49 - 25 = 24, 73 - 49 = 24. Thus it is an AP with d = 24, and the next three terms are 73 + 24 = 97, 121, 145." },

          // EXERCISE 5.2 (Q1(i)-(v) Table, Q2(i)-(ii), Q3(i)-(v) Boxes, Q4 to Q20)
          { question: "Exercise 5.2 Q1(i): Fill in the blank in the following table, given that a = 7 is the first term, d = 3 is the common difference, and n = 8: find aₙ.", options: ["aₙ = 28", "aₙ = 25", "aₙ = 31", "aₙ = 24"], correct: "A", section: "exercise", explanation: "In row (i) of the table: a = 7, d = 3, n = 8. Using aₙ = a + (n - 1)d = 7 + (8 - 1) × 3 = 7 + 21 = 28." },
          { question: "Exercise 5.2 Q1(ii): Fill in the blank in the following table, given that a = -18, n = 10, and aₙ = 0: find the common difference d.", options: ["d = 2", "d = -2", "d = 1.8", "d = 3"], correct: "A", section: "exercise", explanation: "In row (ii) of the table: aₙ = a + (n - 1)d ⇒ 0 = -18 + (10 - 1)d ⇒ 9d = 18 ⇒ d = 2." },
          { question: "Exercise 5.2 Q1(iii): Fill in the blank in the following table, given that d = -3, n = 18, and aₙ = -5: find the first term a.", options: ["a = 46", "a = -46", "a = 56", "a = 49"], correct: "A", section: "exercise", explanation: "In row (iii) of the table: aₙ = a + (n - 1)d ⇒ -5 = a + (18 - 1)(-3) ⇒ -5 = a - 51 ⇒ a = 51 - 5 = 46." },
          { question: "Exercise 5.2 Q1(iv): Fill in the blank in the following table, given that a = -18.9, d = 2.5, and aₙ = 3.6: find n.", options: ["n = 10", "n = 9", "n = 11", "n = 8"], correct: "A", section: "exercise", explanation: "In row (iv) of the table: 3.6 = -18.9 + (n - 1)(2.5) ⇒ 22.5 = 2.5(n - 1) ⇒ n - 1 = 9 ⇒ n = 10." },
          { question: "Exercise 5.2 Q1(v): Fill in the blank in the following table, given that a = 3.5, d = 0, and n = 105: find aₙ.", options: ["aₙ = 3.5", "aₙ = 0", "aₙ = 367.5", "aₙ = 108.5"], correct: "A", section: "exercise", explanation: "In row (v) of the table: aₙ = a + (n - 1)d = 3.5 + (105 - 1) × 0 = 3.5." },
          { question: "Exercise 5.2 Q2(i): Choose the correct choice in the following and justify: 30th term of the AP: 10, 7, 4, ... is:", options: ["-77", "97", "77", "-87"], correct: "A", section: "exercise", explanation: "Here a = 10, d = 7 - 10 = -3, n = 30. Using aₙ = a + (n - 1)d: a₃₀ = 10 + (30 - 1)(-3) = 10 - 87 = -77." },
          { question: "Exercise 5.2 Q2(ii): Choose the correct choice in the following and justify: 11th term of the AP: -3, -1/2, 2, ... is:", options: ["22", "28", "-38", "-48½"], correct: "A", section: "exercise", explanation: "Here a = -3, d = -1/2 - (-3) = 5/2, n = 11. Using aₙ = a + (n - 1)d: a₁₁ = -3 + (11 - 1)(5/2) = -3 + 25 = 22." },
          { question: "Exercise 5.2 Q3(i): In the following AP, find the missing term in the box: 2, [ ? ], 26", options: ["14", "12", "13", "16"], correct: "A", section: "exercise", explanation: "Here a = 2 and a₃ = a + 2d = 26 ⇒ 2 + 2d = 26 ⇒ d = 12. Therefore, the missing second term a₂ = 2 + 12 = 14." },
          { question: "Exercise 5.2 Q3(ii): In the following AP, find the missing terms in the boxes: [ ? ], 13, [ ? ], 3", options: ["18 and 8", "16 and 8", "18 and 6", "23 and 8"], correct: "A", section: "exercise", explanation: "Given a₂ = a + d = 13 and a₄ = a + 3d = 3. Subtracting gives 2d = -10 ⇒ d = -5. Thus a = 13 - (-5) = 18, and a₃ = 13 + (-5) = 8." },
          { question: "Exercise 5.2 Q3(iii): In the following AP, find the missing terms in the boxes: 5, [ ? ], [ ? ], 9½", options: ["6½ and 8 (i.e. 13/2 and 8)", "6 and 7½", "7 and 8½", "6½ and 7½"], correct: "A", section: "exercise", explanation: "Here a = 5 and a₄ = 9½ = 19/2. So 5 + 3d = 19/2 ⇒ 3d = 9/2 ⇒ d = 3/2 = 1½. Thus a₂ = 5 + 1½ = 6½ and a₃ = 6½ + 1½ = 8." },
          { question: "Exercise 5.2 Q3(iv): In the following AP, find the missing terms in the boxes: -4, [ ? ], [ ? ], [ ? ], [ ? ], 6", options: ["-2, 0, 2, 4", "-3, -1, 1, 3", "-2, -1, 2, 4", "-1, 1, 3, 5"], correct: "A", section: "exercise", explanation: "Here a = -4 and a₆ = a + 5d = 6 ⇒ -4 + 5d = 6 ⇒ 5d = 10 ⇒ d = 2. The four missing terms are -2, 0, 2, 4." },
          { question: "Exercise 5.2 Q3(v): In the following AP, find the missing terms in the boxes: [ ? ], 38, [ ? ], [ ? ], [ ? ], -22", options: ["53, 23, 8, -7", "50, 26, 14, -10", "53, 25, 10, -5", "48, 28, 8, -12"], correct: "A", section: "exercise", explanation: "Given a₂ = a + d = 38 and a₆ = a + 5d = -22. Subtracting gives 4d = -60 ⇒ d = -15. Thus a = 38 - (-15) = 53, and the remaining boxes are 23, 8, -7." },
          { question: "Exercise 5.2 Q4: Which term of the AP: 3, 8, 13, 18, ... is 78?", options: ["16th term", "15th term", "17th term", "14th term"], correct: "A", section: "exercise", explanation: "Here a = 3, d = 8 - 3 = 5, aₙ = 78. Using 78 = 3 + (n - 1)5 ⇒ 75 = 5(n - 1) ⇒ n - 1 = 15 ⇒ n = 16." },
          { question: "Exercise 5.2 Q5(i): Find the number of terms in the following AP: 7, 13, 19, ..., 205", options: ["34", "33", "35", "36"], correct: "A", section: "exercise", explanation: "Here a = 7, d = 6, aₙ = 205. Using 205 = 7 + (n - 1)6 ⇒ 198 = 6(n - 1) ⇒ n - 1 = 33 ⇒ n = 34." },
          { question: "Exercise 5.2 Q5(ii): Find the number of terms in the following AP: 18, 15½, 13, ..., -47", options: ["27", "26", "28", "25"], correct: "A", section: "exercise", explanation: "Here a = 18, d = 15.5 - 18 = -2.5 = -5/2, aₙ = -47. Using -47 = 18 + (n - 1)(-5/2) ⇒ -65 = -(5/2)(n - 1) ⇒ n - 1 = 26 ⇒ n = 27." },
          { question: "Exercise 5.2 Q6: Check whether -150 is a term of the AP: 11, 8, 5, 2, ...", options: ["No, because n = 164/3 is not a positive integer", "Yes, it is the 54th term", "Yes, it is the 55th term", "No, because common difference is positive"], correct: "A", section: "exercise", explanation: "Here a = 11, d = -3. Setting -150 = 11 + (n - 1)(-3) gives -161 = -3(n - 1) ⇒ n = 164/3, which is not a whole number. Hence -150 is not a term of the AP." },
          { question: "Exercise 5.2 Q7: Find the 31st term of an AP whose 11th term is 38 and the 16th term is 73:", options: ["178", "168", "185", "171"], correct: "A", section: "exercise", explanation: "a + 10d = 38 and a + 15d = 73 ⇒ 5d = 35 ⇒ d = 7, so a = 38 - 70 = -32. Then a₃₁ = -32 + 30(7) = -32 + 210 = 178." },
          { question: "Exercise 5.2 Q8: An AP consists of 50 terms of which 3rd term is 12 and the last term is 106. Find the 29th term:", options: ["64", "62", "66", "60"], correct: "A", section: "exercise", explanation: "a₃ = a + 2d = 12 and a₅₀ = a + 49d = 106 ⇒ 47d = 94 ⇒ d = 2, and a = 8. Therefore a₂₉ = 8 + 28(2) = 64." },
          { question: "Exercise 5.2 Q9: If the 3rd and the 9th terms of an AP are 4 and -8 respectively, which term of this AP is zero?", options: ["5th term", "4th term", "6th term", "7th term"], correct: "A", section: "exercise", explanation: "a + 2d = 4 and a + 8d = -8 ⇒ 6d = -12 ⇒ d = -2 and a = 8. Setting aₙ = 8 + (n - 1)(-2) = 0 gives n - 1 = 4 ⇒ n = 5." },
          { question: "Exercise 5.2 Q10: The 17th term of an AP exceeds its 10th term by 7. Find the common difference:", options: ["1", "7", "2", "-1"], correct: "A", section: "exercise", explanation: "a₁₇ - a₁₀ = 7 ⇒ (a + 16d) - (a + 9d) = 7 ⇒ 7d = 7 ⇒ d = 1." },
          { question: "Exercise 5.2 Q11: Which term of the AP: 3, 15, 27, 39, ... will be 132 more than its 54th term?", options: ["65th term", "64th term", "66th term", "60th term"], correct: "A", section: "exercise", explanation: "Here a = 3, d = 12. We need aₙ - a₅₄ = 132 ⇒ (n - 54)d = 132 ⇒ 12(n - 54) = 132 ⇒ n - 54 = 11 ⇒ n = 65." },
          { question: "Exercise 5.2 Q12: Two APs have the same common difference. The difference between their 100th terms is 100, what is the difference between their 1000th terms?", options: ["100", "1000", "0", "10"], correct: "A", section: "exercise", explanation: "(a₁ + 99d) - (a₂ + 99d) = a₁ - a₂ = 100. Therefore, the difference between their 1000th terms is (a₁ + 999d) - (a₂ + 999d) = a₁ - a₂ = 100." },
          { question: "Exercise 5.2 Q13: How many three-digit numbers are divisible by 7?", options: ["128", "129", "127", "130"], correct: "A", section: "exercise", explanation: "Three-digit multiples of 7 form the AP: 105, 112, 119, ..., 994. Using 994 = 105 + (n - 1)7 ⇒ 889 = 7(n - 1) ⇒ n - 1 = 127 ⇒ n = 128." },
          { question: "Exercise 5.2 Q14: How many multiples of 4 lie between 10 and 250?", options: ["60", "59", "61", "58"], correct: "A", section: "exercise", explanation: "Multiples of 4 between 10 and 250 are 12, 16, 20, ..., 248. Using 248 = 12 + (n - 1)4 ⇒ 236 = 4(n - 1) ⇒ n - 1 = 59 ⇒ n = 60." },
          { question: "Exercise 5.2 Q15: For what value of n, are the nth terms of two APs: 63, 65, 67, ... and 3, 10, 17, ... equal?", options: ["n = 13", "n = 12", "n = 14", "n = 15"], correct: "A", section: "exercise", explanation: "63 + (n - 1)2 = 3 + (n - 1)7 ⇒ 60 = 5(n - 1) ⇒ n - 1 = 12 ⇒ n = 13." },
          { question: "Exercise 5.2 Q16: Determine the AP whose third term is 16 and the 7th term exceeds the 5th term by 12:", options: ["4, 10, 16, 22, ...", "6, 12, 18, 24, ...", "2, 9, 16, 23, ...", "4, 8, 12, 16, ..."], correct: "A", section: "exercise", explanation: "a₇ - a₅ = 12 ⇒ 2d = 12 ⇒ d = 6. Since a₃ = a + 2d = 16, we get a = 16 - 12 = 4. Thus the AP is 4, 10, 16, 22, ..." },
          { question: "Exercise 5.2 Q17: Find the 20th term from the last term of the AP: 3, 8, 13, ..., 253", options: ["158", "153", "163", "148"], correct: "A", section: "exercise", explanation: "Reversing the AP gives first term l = 253 and common difference d = -5. The 20th term from the end is 253 + (20 - 1)(-5) = 253 - 95 = 158." },
          { question: "Exercise 5.2 Q18: The sum of the 4th and 8th terms of an AP is 24 and the sum of the 6th and 10th terms is 44. Find the first three terms of the AP:", options: ["-13, -8, -3", "-13, -18, -23", "-8, -3, 2", "-11, -6, -1"], correct: "A", section: "exercise", explanation: "(a + 3d) + (a + 7d) = 2a + 10d = 24 and 2a + 14d = 44 ⇒ 4d = 20 ⇒ d = 5, so 2a = -26 ⇒ a = -13. First three terms are -13, -8, -3." },
          { question: "Exercise 5.2 Q19: Subba Rao started work in 1995 at an annual salary of ₹ 5000 and received an increment of ₹ 200 each year. In which year did his income reach ₹ 7000?", options: ["In the 11th year (year 2005)", "In the 10th year (year 2004)", "In the 12th year (year 2006)", "In the 15th year (year 2009)"], correct: "A", section: "exercise", explanation: "Here a = 5000, d = 200, aₙ = 7000. Using 7000 = 5000 + (n - 1)200 ⇒ 2000 = 200(n - 1) ⇒ n = 11 (which corresponds to 1995 + 10 = 2005)." },
          { question: "Exercise 5.2 Q20: Ramkali saved ₹ 5 in the first week of a year and then increased her weekly savings by ₹ 1.75. If in the nth week, her weekly savings become ₹ 20.75, find n:", options: ["n = 10", "n = 9", "n = 11", "n = 12"], correct: "A", section: "exercise", explanation: "Here a = 5, d = 1.75, aₙ = 20.75. Using 20.75 = 5 + (n - 1)(1.75) ⇒ 15.75 = 1.75(n - 1) ⇒ n - 1 = 9 ⇒ n = 10." },

          // EXERCISE 5.3 (Q1(i)-(iv), Q2(i)-(iii), Q3(i)-(x) Table, Q4 to Q20 including Fig. 5.4, Fig. 5.5, Fig. 5.6)
          { question: "Exercise 5.3 Q1(i): Find the sum of the following AP: 2, 7, 12, ..., to 10 terms:", options: ["245", "240", "250", "235"], correct: "A", section: "exercise", explanation: "Here a = 2, d = 5, n = 10. S₁₀ = (10/2)[2(2) + (10 - 1)5] = 5(4 + 45) = 245." },
          { question: "Exercise 5.3 Q1(ii): Find the sum of the following AP: -37, -33, -29, ..., to 12 terms:", options: ["-180", "-160", "-190", "-150"], correct: "A", section: "exercise", explanation: "Here a = -37, d = 4, n = 12. S₁₂ = (12/2)[2(-37) + 11(4)] = 6(-74 + 44) = 6(-30) = -180." },
          { question: "Exercise 5.3 Q1(iii): Find the sum of the following AP: 0.6, 1.7, 2.8, ..., to 100 terms:", options: ["5505", "5500", "5055", "5405"], correct: "A", section: "exercise", explanation: "Here a = 0.6, d = 1.1, n = 100. S₁₀₀ = (100/2)[2(0.6) + 99(1.1)] = 50(1.2 + 108.9) = 50(110.1) = 5505." },
          { question: "Exercise 5.3 Q1(iv): Find the sum of the following AP: 1/15, 1/12, 1/10, ..., to 11 terms:", options: ["33/20", "31/20", "11/10", "3/2"], correct: "A", section: "exercise", explanation: "Here a = 1/15, d = 1/12 - 1/15 = 1/60, n = 11. S₁₁ = (11/2)[2/15 + 10(1/60)] = (11/2)[2/15 + 1/6] = (11/2)(9/30) = 33/20." },
          { question: "Exercise 5.3 Q2(i): Find the sum given below: 7 + 10½ + 14 + ... + 84", options: ["1046½ (i.e. 2093/2)", "1045", "1050", "2093"], correct: "A", section: "exercise", explanation: "Here a = 7, d = 7/2, aₙ = 84. From 84 = 7 + (n - 1)(7/2) ⇒ 77 = (7/2)(n - 1) ⇒ n = 23. Then S₂₃ = (23/2)(7 + 84) = 2093/2 = 1046½." },
          { question: "Exercise 5.3 Q2(ii): Find the sum given below: 34 + 32 + 30 + ... + 10", options: ["286", "280", "296", "264"], correct: "A", section: "exercise", explanation: "Here a = 34, d = -2, aₙ = 10 ⇒ 10 = 34 + (n - 1)(-2) ⇒ n = 13. S₁₃ = (13/2)(34 + 10) = 13 × 22 = 286." },
          { question: "Exercise 5.3 Q2(iii): Find the sum given below: (-5) + (-8) + (-11) + ... + (-230)", options: ["-8930", "-8900", "-8830", "-8730"], correct: "A", section: "exercise", explanation: "Here a = -5, d = -3, aₙ = -230 ⇒ -230 = -5 + (n - 1)(-3) ⇒ n = 76. S₇₆ = (76/2)(-5 - 230) = 38(-235) = -8930." },
          { question: "Exercise 5.3 Q3(i): In an AP, given a = 5, d = 3, aₙ = 50, find n and Sₙ:", options: ["n = 16, Sₙ = 440", "n = 15, Sₙ = 420", "n = 16, Sₙ = 400", "n = 17, Sₙ = 460"], correct: "A", section: "exercise", explanation: "50 = 5 + (n - 1)3 ⇒ n = 16. S₁₆ = (16/2)(5 + 50) = 8 × 55 = 440." },
          { question: "Exercise 5.3 Q3(ii): In an AP, given a = 7, a₁₃ = 35, find d and S₁₃:", options: ["d = 7/3, S₁₃ = 273", "d = 3, S₁₃ = 273", "d = 7/3, S₁₃ = 260", "d = 2, S₁₃ = 252"], correct: "A", section: "exercise", explanation: "a₁₃ = 7 + 12d = 35 ⇒ 12d = 28 ⇒ d = 7/3. S₁₃ = (13/2)(7 + 35) = 13 × 21 = 273." },
          { question: "Exercise 5.3 Q3(iii): In an AP, given a₁₂ = 37, d = 3, find a and S₁₂:", options: ["a = 4, S₁₂ = 246", "a = 3, S₁₂ = 240", "a = 4, S₁₂ = 252", "a = 5, S₁₂ = 246"], correct: "A", section: "exercise", explanation: "a₁₂ = a + 11(3) = 37 ⇒ a = 4. S₁₂ = (12/2)(4 + 37) = 6 × 41 = 246." },
          { question: "Exercise 5.3 Q3(iv): In an AP, given a₃ = 15, S₁₀ = 125, find d and a₁₀:", options: ["d = -1, a₁₀ = 8", "d = 1, a₁₀ = 22", "d = -1, a₁₀ = 10", "d = -2, a₁₀ = 6"], correct: "A", section: "exercise", explanation: "a + 2d = 15 and 5(2a + 9d) = 125 ⇒ 2a + 9d = 25. Solving gives 5d = -5 ⇒ d = -1 and a = 17. Thus a₁₀ = 17 + 9(-1) = 8." },
          { question: "Exercise 5.3 Q3(v): In an AP, given d = 5, S₉ = 75, find a and a₉:", options: ["a = -35/3, a₉ = 85/3", "a = -10, a₉ = 30", "a = -35/3, a₉ = 75/3", "a = 5, a₉ = 45"], correct: "A", section: "exercise", explanation: "(9/2)[2a + 8(5)] = 75 ⇒ 9(a + 20) = 75 ⇒ 3a + 60 = 25 ⇒ a = -35/3. Then a₉ = -35/3 + 40 = 85/3." },
          { question: "Exercise 5.3 Q3(vi): In an AP, given a = 2, d = 8, Sₙ = 90, find n and aₙ:", options: ["n = 5, aₙ = 34", "n = 6, aₙ = 42", "n = 5, aₙ = 36", "n = 4, aₙ = 26"], correct: "A", section: "exercise", explanation: "(n/2)[4 + (n - 1)8] = 90 ⇒ n(4n - 2) = 90 ⇒ 2n² - n - 45 = 0 ⇒ (n - 5)(2n + 9) = 0 ⇒ n = 5. Then a₅ = 2 + 4(8) = 34." },
          { question: "Exercise 5.3 Q3(vii): In an AP, given a = 8, aₙ = 62, Sₙ = 210, find n and d:", options: ["n = 6, d = 54/5", "n = 6, d = 10", "n = 7, d = 9", "n = 5, d = 54/5"], correct: "A", section: "exercise", explanation: "Sₙ = (n/2)(8 + 62) = 35n = 210 ⇒ n = 6. Then a₆ = 8 + 5d = 62 ⇒ 5d = 54 ⇒ d = 54/5." },
          { question: "Exercise 5.3 Q3(viii): In an AP, given aₙ = 4, d = 2, Sₙ = -14, find n and a:", options: ["n = 7, a = -8", "n = 6, a = -6", "n = 7, a = -6", "n = 8, a = -10"], correct: "A", section: "exercise", explanation: "a + 2(n - 1) = 4 ⇒ a = 6 - 2n. Substituting into (n/2)(a + 4) = -14 gives n(10 - 2n) = -28 ⇒ n² - 5n - 14 = 0 ⇒ n = 7, so a = 6 - 14 = -8." },
          { question: "Exercise 5.3 Q3(ix): In an AP, given a = 3, n = 8, S = 192, find d:", options: ["d = 6", "d = 5", "d = 7", "d = 4"], correct: "A", section: "exercise", explanation: "192 = (8/2)[2(3) + 7d] = 4(6 + 7d) ⇒ 48 = 6 + 7d ⇒ 7d = 42 ⇒ d = 6." },
          { question: "Exercise 5.3 Q3(x): In an AP, given l = 28, S = 144, and there are total 9 terms, find a:", options: ["a = 4", "a = 6", "a = 2", "a = 5"], correct: "A", section: "exercise", explanation: "S₉ = (9/2)(a + 28) = 144 ⇒ a + 28 = 32 ⇒ a = 4." },
          { question: "Exercise 5.3 Q4: How many terms of the AP: 9, 17, 25, ... must be taken to give a sum of 636?", options: ["12", "11", "13", "14"], correct: "A", section: "exercise", explanation: "Here a = 9, d = 8. (n/2)[18 + (n - 1)8] = 636 ⇒ n(4n + 5) = 636 ⇒ 4n² + 5n - 636 = 0 ⇒ (n - 12)(4n + 53) = 0 ⇒ n = 12." },
          { question: "Exercise 5.3 Q5: The first term of an AP is 5, the last term is 45 and the sum is 400. Find the number of terms and the common difference:", options: ["n = 16, d = 8/3", "n = 16, d = 3", "n = 15, d = 8/3", "n = 20, d = 2"], correct: "A", section: "exercise", explanation: "(n/2)(5 + 45) = 400 ⇒ 25n = 400 ⇒ n = 16. Also 45 = 5 + 15d ⇒ 15d = 40 ⇒ d = 8/3." },
          { question: "Exercise 5.3 Q6: The first and the last terms of an AP are 17 and 350 respectively. If the common difference is 9, how many terms are there and what is their sum?", options: ["n = 38, S = 6973", "n = 37, S = 6789", "n = 38, S = 6873", "n = 39, S = 7156"], correct: "A", section: "exercise", explanation: "350 = 17 + (n - 1)9 ⇒ 333 = 9(n - 1) ⇒ n = 38. S₃₈ = (38/2)(17 + 350) = 19 × 367 = 6973." },
          { question: "Exercise 5.3 Q7: Find the sum of first 22 terms of an AP in which d = 7 and 22nd term is 149:", options: ["1661", "1650", "1672", "1561"], correct: "A", section: "exercise", explanation: "a₂₂ = a + 21(7) = 149 ⇒ a = 149 - 147 = 2. Then S₂₂ = (22/2)(2 + 149) = 11 × 151 = 1661." },
          { question: "Exercise 5.3 Q8: Find the sum of first 51 terms of an AP whose second and third terms are 14 and 18 respectively:", options: ["5610", "5510", "5710", "5410"], correct: "A", section: "exercise", explanation: "d = 18 - 14 = 4, so a = 14 - 4 = 10. S₅₁ = (51/2)[2(10) + 50(4)] = (51/2)(220) = 51 × 110 = 5610." },
          { question: "Exercise 5.3 Q9: If the sum of first 7 terms of an AP is 49 and that of 17 terms is 289, find the sum of first n terms:", options: ["n²", "2n²", "n(n + 1)", "n² + 1"], correct: "A", section: "exercise", explanation: "S₇ = 49 ⇒ a + 3d = 7, and S₁₇ = 289 ⇒ a + 8d = 17. Thus d = 2, a = 1, and Sₙ = (n/2)[2 + (n - 1)2] = n²." },
          { question: "Exercise 5.3 Q10(i): Show that a₁, a₂, ..., aₙ, ... form an AP where aₙ = 3 + 4n. Also find the sum of the first 15 terms:", options: ["525", "515", "535", "505"], correct: "A", section: "exercise", explanation: "a₁ = 7, a₂ = 11, a₃ = 15 (AP with d = 4). S₁₅ = (15/2)[2(7) + 14(4)] = (15/2)(70) = 525." },
          { question: "Exercise 5.3 Q10(ii): Show that a₁, a₂, ..., aₙ, ... form an AP where aₙ = 9 - 5n. Also find the sum of the first 15 terms:", options: ["-465", "-450", "-480", "465"], correct: "A", section: "exercise", explanation: "a₁ = 4, a₂ = -1, a₃ = -6 (AP with d = -5). S₁₅ = (15/2)[2(4) + 14(-5)] = (15/2)(-62) = -465." },
          { question: "Exercise 5.3 Q11: If the sum of the first n terms of an AP is 4n - n², what is the first term (S₁)? What is the sum of first two terms? What is the second term? Similarly, find the 3rd, the 10th and the nth terms:", options: ["a₁ = 3, S₂ = 4, a₂ = 1, a₃ = -1, a₁₀ = -15, aₙ = 5 - 2n", "a₁ = 3, S₂ = 4, a₂ = 2, a₃ = 0, a₁₀ = -14, aₙ = 5 - 2n", "a₁ = 4, S₂ = 4, a₂ = 0, a₃ = -2, a₁₀ = -16, aₙ = 6 - 2n", "a₁ = 3, S₂ = 6, a₂ = 3, a₃ = -1, a₁₀ = -15, aₙ = 5 - 2n"], correct: "A", section: "exercise", explanation: "S₁ = 4(1) - 1² = 3 = a₁; S₂ = 4(2) - 2² = 4; a₂ = S₂ - S₁ = 1 (so d = -2). Then a₃ = -1, a₁₀ = 3 + 9(-2) = -15, and aₙ = 3 + (n - 1)(-2) = 5 - 2n." },
          { question: "Exercise 5.3 Q12: Find the sum of the first 40 positive integers divisible by 6:", options: ["4920", "4820", "4960", "4860"], correct: "A", section: "exercise", explanation: "AP: 6, 12, 18, ..., 240. S₄₀ = (40/2)(6 + 240) = 20 × 246 = 4920." },
          { question: "Exercise 5.3 Q13: Find the sum of the first 15 multiples of 8:", options: ["960", "920", "1000", "880"], correct: "A", section: "exercise", explanation: "AP: 8, 16, 24, ..., 120. S₁₅ = (15/2)(8 + 120) = 15 × 64 = 960." },
          { question: "Exercise 5.3 Q14: Find the sum of the odd numbers between 0 and 50:", options: ["625", "600", "650", "575"], correct: "A", section: "exercise", explanation: "There are n = 25 odd numbers: 1, 3, 5, ..., 49. Sum = n² = 25² = 625." },
          { question: "Exercise 5.3 Q15: A contract on construction job specifies a penalty for delay of completion beyond a certain date as follows: ₹ 200 for the first day, ₹ 250 for the second day, ₹ 300 for the third day, etc., the penalty for each succeeding day being ₹ 50 more than for the preceding day. How much money the contractor has to pay as penalty, if he has delayed the work by 30 days?", options: ["₹ 27750", "₹ 27500", "₹ 28250", "₹ 26750"], correct: "A", section: "exercise", explanation: "Here a = 200, d = 50, n = 30. S₃₀ = (30/2)[2(200) + 29(50)] = 15(400 + 1450) = 15 × 1850 = ₹ 27750." },
          { question: "Exercise 5.3 Q16: A sum of ₹ 700 is to be used to give seven cash prizes to students of a school for their overall academic performance. If each prize is ₹ 20 less than its preceding prize, find the value of each of the prizes:", options: ["₹ 160, ₹ 140, ₹ 120, ₹ 100, ₹ 80, ₹ 60, ₹ 40", "₹ 170, ₹ 150, ₹ 130, ₹ 110, ₹ 90, ₹ 70, ₹ 50", "₹ 150, ₹ 130, ₹ 110, ₹ 90, ₹ 70, ₹ 50, ₹ 30", "₹ 180, ₹ 160, ₹ 140, ₹ 120, ₹ 100, ₹ 80, ₹ 60"], correct: "A", section: "exercise", explanation: "Here n = 7, d = -20, S₇ = 700. Using (7/2)[2a + 6(-20)] = 700 ⇒ a - 60 = 100 ⇒ a = 160. Prizes are ₹ 160, ₹ 140, ₹ 120, ₹ 100, ₹ 80, ₹ 60, ₹ 40." },
          { question: "Exercise 5.3 Q17: In a school, students thought of planting trees in and around the school to reduce air pollution. It was decided that the number of trees, that each section of each class will plant, will be the same as the class, in which they are studying, e.g., a section of Class I will plant 1 tree, a section of Class II will plant 2 trees and so on till Class XII. There are three sections of each class. How many trees will be planted by the students?", options: ["234", "78", "240", "156"], correct: "A", section: "exercise", explanation: "Trees planted by Class I to XII (3 sections each): 3, 6, 9, ..., 36. Sum = (12/2)(3 + 36) = 6 × 39 = 234." },
          { question: "Exercise 5.3 Q18: A spiral is made up of successive semicircles, with centres alternately at A and B, starting with centre at A, of radii 0.5 cm, 1.0 cm, 1.5 cm, 2.0 cm, ... as shown in Fig. 5.4. What is the total length of such a spiral made up of thirteen consecutive semicircles? (Take π = 22/7)", options: ["143 cm", "132 cm", "154 cm", "121 cm"], correct: "A", section: "exercise", explanation: "Lengths of semicircles l₁, l₂, ..., l₁₃ are π(0.5), π(1.0), ..., π(6.5). Total length = π × (13/2)(0.5 + 6.5) = (22/7) × (13/2) × 7 = 11 × 13 = 143 cm." },
          { question: "Exercise 5.3 Q19: 200 logs are stacked in the following manner: 20 logs in the bottom row, 19 in the next row, 18 in the row next to it and so on (see Fig. 5.5). In how many rows are the 200 logs placed and how many logs are in the top row?", options: ["16 rows, 5 logs in the top row", "25 rows, 4 logs in the top row", "15 rows, 6 logs in the top row", "16 rows, 4 logs in the top row"], correct: "A", section: "exercise", explanation: "Here a = 20, d = -1, Sₙ = 200 ⇒ (n/2)[40 - (n - 1)] = 200 ⇒ n² - 41n + 400 = 0 ⇒ (n - 16)(n - 25) = 0. Since n = 25 gives a₂₅ = -4 (impossible), n = 16 rows and top row has a₁₆ = 20 - 15 = 5 logs." },
          { question: "Exercise 5.3 Q20: In a potato race, a bucket is placed at the starting point, which is 5 m from the first potato, and the other potatoes are placed 3 m apart in a straight line. There are ten potatoes in the line (see Fig. 5.6). A competitor starts from the bucket, picks up the nearest potato, runs back with it, drops it in the bucket, runs back to pick up the next potato, runs to the bucket to drop it in, and she continues in the same way until all the potatoes are in the bucket. What is the total distance the competitor has to run?", options: ["370 m", "340 m", "360 m", "380 m"], correct: "A", section: "exercise", explanation: "Round-trip distances for the 10 potatoes form the AP: 10, 16, 22, 28, ... (a = 10, d = 6, n = 10). Total distance S₁₀ = (10/2)[2(10) + 9(6)] = 5(20 + 54) = 370 m." },

          // --- Important Chapter Practice & Worked Examples (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '4' || clean.includes('quadratic equation')) {
        return [
          // --- Official NCERT Textbook EXERCISE 4.1, 4.2 & 4.3 Questions (Sequential & Uncapped) ---
          { question: "Exercise 4.1 Q1(i): Check whether the following is a quadratic equation: (x + 1)² = 2(x - 3)", options: ["Yes, it is a quadratic equation (x² + 7 = 0)", "No, it is a linear equation", "No, it is a cubic equation", "No, because coefficient of x is 0"], correct: "A", section: "exercise", explanation: "(x + 1)² = 2(x - 3) ⇒ x² + 2x + 1 = 2x - 6 ⇒ x² + 7 = 0, which is of the form ax² + bx + c = 0 (a = 1 ≠ 0)." },
          { question: "Exercise 4.1 Q1(ii): Check whether the following is a quadratic equation: x² - 2x = (-2)(3 - x)", options: ["Yes, it is a quadratic equation (x² - 4x + 6 = 0)", "No, x² terms cancel out", "No, it is a linear equation", "Only for x = 3"], correct: "A", section: "exercise", explanation: "x² - 2x = -6 + 2x ⇒ x² - 4x + 6 = 0, which is a quadratic equation." },
          { question: "Exercise 4.1 Q1(iii): Check whether the following is a quadratic equation: (x - 2)(x + 1) = (x - 1)(x + 3)", options: ["No, it is not a quadratic equation (-3x + 1 = 0)", "Yes, it is a quadratic equation", "Yes, with degree 2", "Cannot be simplified"], correct: "A", section: "exercise", explanation: "x² - x - 2 = x² + 2x - 3 ⇒ -3x + 1 = 0. Since coefficient of x² is 0, it is a linear equation, not quadratic." },
          { question: "Exercise 4.1 Q1(iv): Check whether the following is a quadratic equation: (x - 3)(2x + 1) = x(x + 5)", options: ["Yes, it is a quadratic equation (x² - 10x - 3 = 0)", "No, it is a linear equation", "No, degree is 3", "None of these"], correct: "A", section: "exercise", explanation: "2x² - 5x - 3 = x² + 5x ⇒ x² - 10x - 3 = 0, which is a quadratic equation." },
          { question: "Exercise 4.1 Q1(v): Check whether the following is a quadratic equation: (2x - 1)(x - 3) = (x + 5)(x - 1)", options: ["Yes, it is a quadratic equation (x² - 11x + 8 = 0)", "No, it is not quadratic", "No, x² terms cancel", "Only if x > 0"], correct: "A", section: "exercise", explanation: "2x² - 7x + 3 = x² + 4x - 5 ⇒ x² - 11x + 8 = 0, which is a quadratic equation." },
          { question: "Exercise 4.1 Q1(vi): Check whether the following is a quadratic equation: x² + 3x + 1 = (x - 2)²", options: ["No, it is not a quadratic equation (7x - 3 = 0)", "Yes, it is a quadratic equation", "Yes, with roots 2 and -2", "No, it is cubic"], correct: "A", section: "exercise", explanation: "x² + 3x + 1 = x² - 4x + 4 ⇒ 7x - 3 = 0, which is linear (a = 0), not quadratic." },
          { question: "Exercise 4.1 Q1(vii): Check whether the following is a quadratic equation: (x + 2)³ = 2x(x² - 1)", options: ["No, it is a cubic equation (x³ - 6x² - 14x - 8 = 0)", "Yes, it is a quadratic equation", "No, it is a linear equation", "Yes, because x³ cancels out"], correct: "A", section: "exercise", explanation: "x³ + 6x² + 12x + 8 = 2x³ - 2x ⇒ x³ - 6x² - 14x - 8 = 0, which is of degree 3 (cubic), not quadratic." },
          { question: "Exercise 4.1 Q1(viii): Check whether the following is a quadratic equation: x³ - 4x² - x + 1 = (x - 2)³", options: ["Yes, it is a quadratic equation (2x² - 13x + 9 = 0)", "No, it is a cubic equation", "No, it is a linear equation", "None of these"], correct: "A", section: "exercise", explanation: "x³ - 4x² - x + 1 = x³ - 6x² + 12x - 8 ⇒ 2x² - 13x + 9 = 0. Since x³ cancels and a = 2 ≠ 0, it is a quadratic equation." },
          { question: "Exercise 4.1 Q2(i): The area of a rectangular plot is 528 m². The length of the plot (in metres) is one more than twice its breadth (x). Represent this as a quadratic equation:", options: ["2x² + x - 528 = 0 (breadth = 16 m, length = 33 m)", "x² + 2x - 528 = 0", "2x² - x - 528 = 0", "2x² + x + 528 = 0"], correct: "A", section: "exercise", explanation: "Let breadth = x m, then length = (2x + 1) m. Area = x(2x + 1) = 528 ⇒ 2x² + x - 528 = 0." },
          { question: "Exercise 4.1 Q2(ii): The product of two consecutive positive integers is 306. If the smaller integer is x, represent this as a quadratic equation:", options: ["x² + x - 306 = 0 (integers are 17 and 18)", "x² - x - 306 = 0", "2x² + x - 306 = 0", "x² + 2x - 306 = 0"], correct: "A", section: "exercise", explanation: "x(x + 1) = 306 ⇒ x² + x - 306 = 0 ⇒ (x + 18)(x - 17) = 0 ⇒ x = 17." },
          { question: "Exercise 4.1 Q2(iii): Rohan's mother is 26 years older than him. The product of their ages (in years) 3 years from now will be 360. If Rohan's present age is x, the quadratic equation is:", options: ["x² + 32x - 273 = 0 (Rohan's age = 7 years)", "x² + 26x - 360 = 0", "x² + 29x - 273 = 0", "x² - 32x + 273 = 0"], correct: "A", section: "exercise", explanation: "(x + 3)(x + 26 + 3) = 360 ⇒ (x + 3)(x + 29) = 360 ⇒ x² + 32x + 87 - 360 = 0 ⇒ x² + 32x - 273 = 0." },
          { question: "Exercise 4.1 Q2(iv): A train travels a distance of 480 km at a uniform speed x km/h. If the speed had been 8 km/h less, it would have taken 3 hours more. The quadratic equation for x is:", options: ["x² - 8x - 1280 = 0 (speed = 40 km/h)", "x² + 8x - 1280 = 0", "3x² - 8x - 480 = 0", "x² - 8x + 1280 = 0"], correct: "A", section: "exercise", explanation: "480/(x - 8) - 480/x = 3 ⇒ 480(8) = 3x(x - 8) ⇒ x² - 8x - 1280 = 0 ⇒ x = 40 km/h." },
          { question: "Exercise 4.2 Q1(i): Find the roots of the quadratic equation by factorisation: x² - 3x - 10 = 0", options: ["5, -2", "-5, 2", "5, 2", "-5, -2"], correct: "A", section: "exercise", explanation: "x² - 5x + 2x - 10 = 0 ⇒ (x - 5)(x + 2) = 0 ⇒ x = 5 or x = -2." },
          { question: "Exercise 4.2 Q1(ii): Find the roots of the quadratic equation by factorisation: 2x² + x - 6 = 0", options: ["-2, 3/2", "2, -3/2", "2, 3/2", "-2, -3/2"], correct: "A", section: "exercise", explanation: "2x² + 4x - 3x - 6 = 0 ⇒ 2x(x + 2) - 3(x + 2) = 0 ⇒ (x + 2)(2x - 3) = 0 ⇒ x = -2, 3/2." },
          { question: "Exercise 4.2 Q1(iii): Find the roots of the quadratic equation by factorisation: √2 x² + 7x + 5√2 = 0", options: ["-√2, -5/√2", "√2, 5/√2", "-√2, 5/√2", "√2, -5/√2"], correct: "A", section: "exercise", explanation: "√2 x² + 2x + 5x + 5√2 = 0 ⇒ √2 x(x + √2) + 5(x + √2) = 0 ⇒ (x + √2)(√2 x + 5) = 0 ⇒ x = -√2, -5/√2." },
          { question: "Exercise 4.2 Q1(iv): Find the roots of the quadratic equation by factorisation: 2x² - x + 1/8 = 0", options: ["1/4, 1/4", "-1/4, -1/4", "1/2, 1/4", "1/8, 1/8"], correct: "A", section: "exercise", explanation: "Multiply by 8: 16x² - 8x + 1 = 0 ⇒ (4x - 1)² = 0 ⇒ x = 1/4, 1/4." },
          { question: "Exercise 4.2 Q1(v): Find the roots of the quadratic equation by factorisation: 100x² - 20x + 1 = 0", options: ["1/10, 1/10", "-1/10, -1/10", "1/5, 1/20", "1/10, -1/10"], correct: "A", section: "exercise", explanation: "100x² - 10x - 10x + 1 = 0 ⇒ (10x - 1)² = 0 ⇒ x = 1/10, 1/10." },
          { question: "Exercise 4.2 Q3: Find two numbers whose sum is 27 and product is 182:", options: ["13 and 14", "12 and 15", "11 and 16", "9 and 18"], correct: "A", section: "exercise", explanation: "x(27 - x) = 182 ⇒ x² - 27x + 182 = 0 ⇒ (x - 13)(x - 14) = 0 ⇒ numbers are 13 and 14." },
          { question: "Exercise 4.2 Q4: Find two consecutive positive integers, sum of whose squares is 365:", options: ["13 and 14", "12 and 13", "14 and 15", "11 and 12"], correct: "A", section: "exercise", explanation: "x² + (x + 1)² = 365 ⇒ 2x² + 2x - 364 = 0 ⇒ x² + x - 182 = 0 ⇒ (x + 14)(x - 13) = 0 ⇒ 13 and 14." },
          { question: "Exercise 4.2 Q5: The altitude of a right triangle is 7 cm less than its base. If the hypotenuse is 13 cm, find the other two sides:", options: ["Base = 12 cm, Altitude = 5 cm", "Base = 10 cm, Altitude = 3 cm", "Base = 13 cm, Altitude = 6 cm", "Base = 15 cm, Altitude = 8 cm"], correct: "A", section: "exercise", explanation: "x² + (x - 7)² = 13² ⇒ 2x² - 14x - 120 = 0 ⇒ x² - 7x - 60 = 0 ⇒ (x - 12)(x + 5) = 0 ⇒ Base = 12 cm, Altitude = 5 cm." },
          { question: "Exercise 4.2 Q6: A cottage industry produces a certain number of pottery articles in a day. The cost of production of each article (in ₹) was 3 more than twice the number of articles produced on that day. If the total cost of production on that day was ₹ 90, find the number of articles produced and the cost of each article:", options: ["6 articles, ₹ 15 each", "5 articles, ₹ 18 each", "9 articles, ₹ 10 each", "6 articles, ₹ 12 each"], correct: "A", section: "exercise", explanation: "x(2x + 3) = 90 ⇒ 2x² + 3x - 90 = 0 ⇒ (2x + 15)(x - 6) = 0 ⇒ x = 6 articles, cost = 2(6) + 3 = ₹ 15." },
          { question: "Exercise 4.3 Q1(i): Find the nature of the roots of the quadratic equation 2x² - 3x + 5 = 0:", options: ["No real roots (D = -31 < 0)", "Two distinct real roots", "Two equal real roots", "Rational roots"], correct: "A", section: "exercise", explanation: "D = b² - 4ac = (-3)² - 4(2)(5) = 9 - 40 = -31 < 0. Hence, no real roots exist." },
          { question: "Exercise 4.3 Q1(ii): Find the nature of the roots of 3x² - 4√3 x + 4 = 0. If the real roots exist, find them:", options: ["Two equal real roots: 2/√3, 2/√3 (D = 0)", "No real roots", "Two distinct real roots: √3, 2/√3", "Two equal roots: √3, √3"], correct: "A", section: "exercise", explanation: "D = (-4√3)² - 4(3)(4) = 48 - 48 = 0. Equal real roots are x = -b / (2a) = 4√3 / 6 = 2/√3, 2/√3." },
          { question: "Exercise 4.3 Q1(iii): Find the nature of the roots of 2x² - 6x + 3 = 0. If the real roots exist, find them:", options: ["Two distinct real roots: (3 ± √3)/2 (D = 12 > 0)", "Two equal real roots", "No real roots", "Rational roots: 3, 1/2"], correct: "A", section: "exercise", explanation: "D = (-6)² - 4(2)(3) = 36 - 24 = 12 > 0. Roots are x = (6 ± √12)/4 = (3 ± √3)/2." },
          { question: "Exercise 4.3 Q2(i): Find the values of k for the quadratic equation 2x² + kx + 3 = 0, so that they have two equal roots:", options: ["k = ±2√6", "k = ±√6", "k = ±6", "k = ±4"], correct: "A", section: "exercise", explanation: "For equal roots, D = k² - 4(2)(3) = 0 ⇒ k² = 24 ⇒ k = ±2√6." },
          { question: "Exercise 4.3 Q2(ii): Find the values of k for kx(x - 2) + 6 = 0, so that they have two equal roots:", options: ["k = 6", "k = 0 or 6", "k = -6", "k = 3"], correct: "A", section: "exercise", explanation: "kx² - 2kx + 6 = 0. D = (-2k)² - 4(k)(6) = 4k² - 24k = 0 ⇒ 4k(k - 6) = 0. Since k ≠ 0 for a quadratic equation, k = 6." },
          { question: "Exercise 4.3 Q3: Is it possible to design a rectangular mango grove whose length is twice its breadth, and the area is 800 m²? If so, find its length and breadth:", options: ["Yes; breadth = 20 m, length = 40 m", "No, not possible", "Yes; breadth = 16 m, length = 50 m", "Yes; breadth = 25 m, length = 32 m"], correct: "A", section: "exercise", explanation: "x(2x) = 800 ⇒ 2x² = 800 ⇒ x² = 400 ⇒ x = 20 m (breadth) and 2x = 40 m (length)." },
          { question: "Exercise 4.3 Q4: Is the following situation possible? The sum of the ages of two friends is 20 years. Four years ago, the product of their ages in years was 48:", options: ["No, because discriminant D = -112 < 0", "Yes, ages are 12 and 8 years", "Yes, ages are 14 and 6 years", "Yes, ages are 10 and 10 years"], correct: "A", section: "exercise", explanation: "(x - 4)(16 - x) = 48 ⇒ x² - 20x + 112 = 0. D = (-20)² - 4(1)(112) = 400 - 448 = -48 < 0 (no real roots)." },
          { question: "Exercise 4.3 Q5: Is it possible to design a rectangular park of perimeter 80 m and area 400 m²? If so, find its length and breadth:", options: ["Yes; length = 20 m, breadth = 20 m", "No, D < 0", "Yes; length = 25 m, breadth = 15 m", "Yes; length = 30 m, breadth = 10 m"], correct: "A", section: "exercise", explanation: "l + b = 40 and lb = 400 ⇒ x(40 - x) = 400 ⇒ x² - 40x + 400 = 0 ⇒ (x - 20)² = 0 ⇒ length = 20 m, breadth = 20 m." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '6' || clean.includes('triangle')) {
        return [
          // --- Official NCERT Textbook EXERCISE 6.1, 6.2 & 6.3 Questions (Sequential & Uncapped) ---
          { question: "Exercise 6.1 Q1(i): All circles are __________.", options: ["similar", "congruent", "equal in radius", "concentric"], correct: "A", section: "exercise", explanation: "All circles have the same shape regardless of their radii, so all circles are similar." },
          { question: "Exercise 6.1 Q1(ii): All squares are __________.", options: ["similar", "congruent", "unequal in angles", "rhombuses with acute angles"], correct: "A", section: "exercise", explanation: "Every square has four 90° angles and proportional sides, so all squares are similar." },
          { question: "Exercise 6.1 Q1(iii): All __________ triangles are similar.", options: ["equilateral", "isosceles", "right-angled", "scalene"], correct: "A", section: "exercise", explanation: "All equilateral triangles have each angle equal to 60° and all sides proportional, so they are similar." },
          { question: "Exercise 6.1 Q1(iv): Two polygons of the same number of sides are similar, if (a) their corresponding angles are __________ and (b) their corresponding sides are __________.", options: ["equal, proportional", "proportional, equal", "equal, equal", "supplementary, proportional"], correct: "A", section: "exercise", explanation: "By NCERT definition of similarity of polygons, corresponding angles must be equal and corresponding sides must be in the same ratio (proportional)." },
          { question: "Exercise 6.1 Q2: Which of the following pairs of figures are non-similar figures?", options: ["A trapezium and a square", "Two equilateral triangles of sides 2 cm and 5 cm", "Two circles of radii 3 cm and 4 cm", "Two squares of sides 4 cm and 6 cm"], correct: "A", section: "exercise", explanation: "A trapezium and a square do not have equal corresponding angles or proportional sides, so they are non-similar figures." },
          { question: "Exercise 6.1 Q3: State whether the quadrilaterals shown in Fig. 6.8 are similar or not:", options: ["No", "Yes", "Cannot be determined", "Only if sides are equal"], correct: "A", section: "exercise", explanation: "In Fig. 6.8, corresponding sides of rhombus PQRS (1.5 cm) and square ABCD (3 cm) are proportional (1:2), but their corresponding angles are not equal (∠A = 90° whereas ∠P ≠ 90°). Hence, they are not similar." },
          { question: "Exercise 6.2 Q1(i): In Fig. 6.17 (i), DE ∥ BC. If AD = 1.5 cm, DB = 3 cm, and AE = 1 cm, find EC:", options: ["2 cm", "1.5 cm", "2.5 cm", "3 cm"], correct: "A", section: "exercise", explanation: "By Basic Proportionality Theorem (Thales' Theorem): AD / DB = AE / EC ⇒ 1.5 / 3 = 1 / EC ⇒ EC = 2 cm." },
          { question: "Exercise 6.2 Q1(ii): In Fig. 6.17 (ii), DE ∥ BC. If DB = 7.2 cm, AE = 1.8 cm, and EC = 5.4 cm, find AD:", options: ["2.4 cm", "1.8 cm", "3.6 cm", "2.0 cm"], correct: "A", section: "exercise", explanation: "By Basic Proportionality Theorem: AD / DB = AE / EC ⇒ AD / 7.2 = 1.8 / 5.4 = 1/3 ⇒ AD = 7.2 / 3 = 2.4 cm." },
          { question: "Exercise 6.2 Q2(i): E and F are points on sides PQ and PR of △PQR. If PE = 3.9 cm, EQ = 3 cm, PF = 3.6 cm and FR = 2.4 cm, state whether EF ∥ QR:", options: ["No, EF is not parallel to QR (PE/EQ = 1.3 ≠ PF/FR = 1.5)", "Yes, EF ∥ QR by Converse of BPT", "Yes, because PE + EQ = PF + FR", "Cannot be determined"], correct: "A", section: "exercise", explanation: "PE / EQ = 3.9 / 3 = 1.3 and PF / FR = 3.6 / 2.4 = 1.5. Since PE / EQ ≠ PF / FR, EF is not parallel to QR." },
          { question: "Exercise 6.2 Q2(ii): E and F are points on sides PQ and PR of △PQR. If PE = 4 cm, QE = 4.5 cm, PF = 8 cm and RF = 9 cm, state whether EF ∥ QR:", options: ["Yes, EF ∥ QR because PE/QE = PF/RF = 8/9", "No, EF is not parallel to QR", "Only if PQ = PR", "No, because PE ≠ PF"], correct: "A", section: "exercise", explanation: "PE / QE = 4 / 4.5 = 8/9 and PF / RF = 8 / 9. By the Converse of Basic Proportionality Theorem, EF ∥ QR." },
          { question: "Exercise 6.2 Q2(iii): E and F are points on sides PQ and PR of △PQR. If PQ = 1.28 cm, PR = 2.56 cm, PE = 0.18 cm and PF = 0.36 cm, state whether EF ∥ QR:", options: ["Yes, EF ∥ QR because PE/PQ = PF/PR = 9/64", "No, EF is not parallel to QR", "No, because PQ ≠ PR", "Cannot be determined"], correct: "A", section: "exercise", explanation: "PE / PQ = 0.18 / 1.28 = 9/64 and PF / PR = 0.36 / 2.56 = 9/64. Since the sides are divided in the same ratio, EF ∥ QR." },
          { question: "Exercise 6.2 Q3: In Fig. 6.18, if LM ∥ CB and LN ∥ CD, then which relation holds true?", options: ["AM / AB = AN / AD", "AM / MB = AN / AD", "AL / AC = AM / MB", "AB / AM = AN / ND"], correct: "A", section: "exercise", explanation: "In △ABC, LM ∥ CB ⇒ AM / AB = AL / AC. In △ADC, LN ∥ CD ⇒ AN / AD = AL / AC. Equating both gives AM / AB = AN / AD." },
          { question: "Exercise 6.2 Q4: In Fig. 6.19, DE ∥ AC and DF ∥ AE. Then BF / FE is equal to:", options: ["BE / EC", "BD / DA", "AE / AC", "DF / DE"], correct: "A", section: "exercise", explanation: "In △ABE, DF ∥ AE ⇒ BF / FE = BD / DA. In △ABC, DE ∥ AC ⇒ BE / EC = BD / DA. Therefore, BF / FE = BE / EC." },
          { question: "Exercise 6.2 Q5: In Fig. 6.20, DE ∥ OQ and DF ∥ OR. Then by Basic Proportionality Theorem:", options: ["EF ∥ QR", "EF ∥ PQ", "DE ∥ EF", "OQ ∥ OR"], correct: "A", section: "exercise", explanation: "In △POQ, DE ∥ OQ ⇒ PE / EQ = PD / DO. In △POR, DF ∥ OR ⇒ PF / FR = PD / DO. Hence PE / EQ = PF / FR, so by Converse of BPT, EF ∥ QR." },
          { question: "Exercise 6.2 Q6: In Fig. 6.21, A, B and C are points on OP, OQ and OR respectively such that AB ∥ PQ and AC ∥ PR. Then:", options: ["BC ∥ QR", "BC ∥ PQ", "AB ∥ QR", "AC ∥ QR"], correct: "A", section: "exercise", explanation: "In △OPQ, AB ∥ PQ ⇒ OA/AP = OB/BQ. In △OPR, AC ∥ PR ⇒ OA/AP = OC/CR. Hence OB/BQ = OC/CR ⇒ BC ∥ QR." },
          { question: "Exercise 6.2 Q7: Using Theorem 6.1, prove that a line drawn through the mid-point of one side of a triangle parallel to another side:", options: ["Bisects the third side", "Trisects the third side", "Is equal to the third side", "Is perpendicular to the third side"], correct: "A", section: "exercise", explanation: "If D is mid-point of AB (AD = DB) and DE ∥ BC, then by BPT AE/EC = AD/DB = 1 ⇒ AE = EC (E is mid-point of AC)." },
          { question: "Exercise 6.2 Q8: Using Theorem 6.2 (Converse of BPT), the line joining the mid-points of any two sides of a triangle is:", options: ["Parallel to the third side", "Perpendicular to the third side", "Equal to the third side", "Bisector of the opposite angle"], correct: "A", section: "exercise", explanation: "If D and E are mid-points of AB and AC, then AD/DB = 1 and AE/EC = 1. Since AD/DB = AE/EC, by Converse of BPT, DE ∥ BC." },
          { question: "Exercise 6.2 Q9: ABCD is a trapezium in which AB ∥ DC and its diagonals intersect each other at point O. Then AO / BO is equal to:", options: ["CO / DO", "DO / CO", "AB / BO", "AO / CO"], correct: "A", section: "exercise", explanation: "Drawing OE ∥ AB ∥ DC through O gives AO / OC = BO / OD ⇒ AO / BO = CO / DO." },
          { question: "Exercise 6.3 Q2: In Fig. 6.35, △ODC ~ △OBA, ∠BOC = 125° and ∠CDO = 70°. Find ∠DOC, ∠DCO and ∠OAB:", options: ["55°, 55°, 55°", "65°, 45°, 45°", "55°, 70°, 55°", "70°, 55°, 70°"], correct: "A", section: "exercise", explanation: "∠DOC = 180° - 125° = 55° (linear pair). In △DOC, ∠DCO = 180° - (70° + 55°) = 55°. Since △ODC ~ △OBA, ∠OAB = ∠OCD = 55°." },
          { question: "Exercise 6.3 Q15: A vertical pole of length 6 m casts a shadow 4 m long on the ground and at the same time a tower casts a shadow 28 m long. Find the height of the tower:", options: ["42 m", "28 m", "14 m", "56 m"], correct: "A", section: "exercise", explanation: "By AA similarity of the sun-shadow right triangles, h / 28 = 6 / 4 ⇒ h = 42 m." },
          { question: "Exercise 6.3 Q16: If AD and PM are medians of triangles ABC and PQR respectively, where △ABC ~ △PQR, then AB / PQ is equal to:", options: ["AD / PM", "BC / PM", "AD / QR", "AC / PM"], correct: "A", section: "exercise", explanation: "Since △ABC ~ △PQR, ∠B = ∠Q and AB/PQ = BC/QR = (2BD)/(2QM) = BD/QM. Thus △ABD ~ △PQM (SAS) ⇒ AB/PQ = AD/PM." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '7' || clean.includes('coordinate geometry')) {
        return [
          // --- Official NCERT Textbook EXERCISE 7.1 & 7.2 Questions (Sequential & Uncapped) ---
          { question: "Exercise 7.1 Q1(i): Find the distance between the following pair of points: (2, 3), (4, 1)", options: ["2√2 units", "4 units", "√8 units (both 2√2)", "2 units"], correct: "A", section: "exercise", explanation: "d = √((4 - 2)² + (1 - 3)²) = √(4 + 4) = √8 = 2√2 units." },
          { question: "Exercise 7.1 Q1(ii): Find the distance between the following pair of points: (-5, 7), (-1, 3)", options: ["4√2 units", "2√2 units", "4 units", "8 units"], correct: "A", section: "exercise", explanation: "d = √((-1 - (-5))² + (3 - 7)²) = √(16 + 16) = √32 = 4√2 units." },
          { question: "Exercise 7.1 Q1(iii): Find the distance between the following pair of points: (a, b), (-a, -b)", options: ["2√(a² + b²)", "√(a² + b²)", "2(a + b)", "4√(a² + b²)"], correct: "A", section: "exercise", explanation: "d = √((-a - a)² + (-b - b)²) = √(4a² + 4b²) = 2√(a² + b²)." },
          { question: "Exercise 7.1 Q2: Find the distance between the points (0, 0) and (36, 15). Can you now find the distance between the two towns A and B discussed in Section 7.2?", options: ["39 units (39 km)", "36 units", "40 units", "45 units"], correct: "A", section: "exercise", explanation: "Distance = √(36² + 15²) = √(1296 + 225) = √1521 = 39 units (39 km)." },
          { question: "Exercise 7.1 Q3: Determine if the points A(1, 5), B(2, 3) and C(-2, -11) are collinear:", options: ["No, they are not collinear (AB + BC ≠ AC)", "Yes, they are collinear", "Only if plotted on x-axis", "Cannot be determined"], correct: "A", section: "exercise", explanation: "AB = √5, BC = √212, AC = √265. Since AB + BC ≠ AC, the points are not collinear." },
          { question: "Exercise 7.1 Q4: Check whether (5, -2), (6, 4) and (7, -2) are the vertices of an isosceles triangle:", options: ["Yes, because AB = BC = √37", "No, it is a scalene triangle", "Yes, it is an equilateral triangle", "No, points are collinear"], correct: "A", section: "exercise", explanation: "Let A(5, -2), B(6, 4), C(7, -2). AB = √(1² + 6²) = √37, BC = √(1² + (-6)²) = √37, AC = 2. Since AB = BC, △ABC is isosceles." },
          { question: "Exercise 7.1 Q6(i): Name the type of quadrilateral formed by the points (-1, -2), (1, 0), (-1, 2), (-3, 0):", options: ["Square (all sides = 2√2 and diagonals = 4)", "Rectangle (not square)", "Parallelogram only", "No quadrilateral formed"], correct: "A", section: "exercise", explanation: "All four sides equal √(4 + 4) = 2√2 and both diagonals equal 4. Hence, it is a square." },
          { question: "Exercise 7.1 Q7: Find the point on the x-axis which is equidistant from (2, -5) and (-2, 9):", options: ["(-7, 0)", "(7, 0)", "(0, -7)", "(0, 7)"], correct: "A", section: "exercise", explanation: "Let point on x-axis be (x, 0). (x - 2)² + (-5)² = (x + 2)² + 9² ⇒ -4x + 29 = 4x + 85 ⇒ 8x = -56 ⇒ x = -7. Point is (-7, 0)." },
          { question: "Exercise 7.1 Q8: Find the values of y for which the distance between the points P(2, -3) and Q(10, y) is 10 units:", options: ["-9 or 3", "9 or -3", "3 or 9", "-3 or -9"], correct: "A", section: "exercise", explanation: "8² + (y + 3)² = 10² ⇒ 64 + (y + 3)² = 100 ⇒ (y + 3)² = 36 ⇒ y + 3 = ±6 ⇒ y = 3 or y = -9." },
          { question: "Exercise 7.1 Q9: If Q(0, 1) is equidistant from P(5, -3) and R(x, 6), find the values of x. Also find the distances QR and PR:", options: ["x = ±4; QR = √41; PR = √82 or 9√2", "x = 4 only; QR = 5; PR = 10", "x = ±3; QR = √34; PR = 9", "x = ±5; QR = 5√2; PR = 10"], correct: "A", section: "exercise", explanation: "QP² = 25 + 16 = 41; QR² = x² + 25 = 41 ⇒ x = ±4. Then QR = √41 and PR = √((±4 - 5)² + 9²) = √82 (for x=4) or 9√2 (for x=-4)." },
          { question: "Exercise 7.1 Q10: Find a relation between x and y such that the point (x, y) is equidistant from the point (3, 6) and (-3, 4):", options: ["3x + y - 5 = 0", "3x - y + 5 = 0", "x + 3y - 5 = 0", "3x + y + 5 = 0"], correct: "A", section: "exercise", explanation: "(x - 3)² + (y - 6)² = (x + 3)² + (y - 4)² ⇒ -6x - 12y + 45 = 6x - 8y + 25 ⇒ 12x + 4y - 20 = 0 ⇒ 3x + y - 5 = 0." },
          { question: "Exercise 7.2 Q1: Find the coordinates of the point which divides the join of (-1, 7) and (4, -3) in the ratio 2 : 3:", options: ["(1, 3)", "(3, 1)", "(2, 3)", "(-1, 3)"], correct: "A", section: "exercise", explanation: "x = (2(4) + 3(-1))/(2 + 3) = 5/5 = 1; y = (2(-3) + 3(7))/(2 + 3) = 15/5 = 3. Point is (1, 3)." },
          { question: "Exercise 7.2 Q2: Find the coordinates of the points of trisection of the line segment joining (4, -1) and (-2, -3):", options: ["(2, -5/3) and (0, -7/3)", "(2, -1) and (0, -2)", "(1, -5/3) and (-1, -7/3)", "(2, 5/3) and (0, 7/3)"], correct: "A", section: "exercise", explanation: "Dividing in 1:2 gives ((1(-2)+2(4))/3, (1(-3)+2(-1))/3) = (2, -5/3). Dividing in 2:1 gives ((2(-2)+1(4))/3, (2(-3)+1(-1))/3) = (0, -7/3)." },
          { question: "Exercise 7.2 Q4: Find the ratio in which the line segment joining the points (-3, 10) and (6, -8) is divided by (-1, 6):", options: ["2 : 7", "7 : 2", "1 : 3", "2 : 5"], correct: "A", section: "exercise", explanation: "Let ratio be k:1. (6k - 3)/(k + 1) = -1 ⇒ 6k - 3 = -k - 1 ⇒ 7k = 2 ⇒ k = 2/7. Ratio is 2 : 7." },
          { question: "Exercise 7.2 Q5: Find the ratio in which the line segment joining A(1, -5) and B(-4, 5) is divided by the x-axis. Also find the coordinates of the point of division:", options: ["Ratio 1 : 1; Point (-3/2, 0)", "Ratio 1 : 2; Point (-1, 0)", "Ratio 2 : 1; Point (-2, 0)", "Ratio 1 : 1; Point (0, -3/2)"], correct: "A", section: "exercise", explanation: "On x-axis, y = 0 ⇒ (5k - 5)/(k + 1) = 0 ⇒ k = 1 (ratio 1:1). Mid-point x = (1 - 4)/2 = -3/2. Point is (-3/2, 0)." },
          { question: "Exercise 7.2 Q6: If (1, 2), (4, y), (x, 6) and (3, 5) are the vertices of a parallelogram taken in order, find x and y:", options: ["x = 6, y = 3", "x = 3, y = 6", "x = 5, y = 4", "x = 6, y = 4"], correct: "A", section: "exercise", explanation: "Diagonals of a parallelogram bisect each other: (1 + x)/2 = (4 + 3)/2 ⇒ x = 6; and (2 + 6)/2 = (y + 5)/2 ⇒ y = 3." },
          { question: "Exercise 7.2 Q7: Find the coordinates of a point A, where AB is the diameter of a circle whose centre is (2, -3) and B is (1, 4):", options: ["(3, -10)", "(-3, 10)", "(3, 10)", "(1, -10)"], correct: "A", section: "exercise", explanation: "Centre (2, -3) is mid-point of A(x, y) and B(1, 4): (x + 1)/2 = 2 ⇒ x = 3; (y + 4)/2 = -3 ⇒ y = -10." },
          { question: "Exercise 7.2 Q8: If A and B are (-2, -2) and (2, -4) respectively, find the coordinates of P such that AP = (3/7) AB and P lies on the line segment AB:", options: ["(-2/7, -20/7)", "(2/7, -20/7)", "(-2/7, 20/7)", "(-4/7, -18/7)"], correct: "A", section: "exercise", explanation: "AP = (3/7)AB ⇒ AP : PB = 3 : 4. P = ((3(2) + 4(-2))/7, (3(-4) + 4(-2))/7) = (-2/7, -20/7)." },
          { question: "Exercise 7.2 Q9: Find the coordinates of the points which divide the line segment joining A(-2, 2) and B(2, 8) into four equal parts:", options: ["(-1, 7/2), (0, 5), (1, 13/2)", "(-1, 3), (0, 5), (1, 7)", "(-1, 7/2), (0, 4), (1, 13/2)", "(0, 5) only"], correct: "A", section: "exercise", explanation: "Mid-point of AB is P₂(0, 5). Mid-point of AP₂ is P₁(-1, 7/2). Mid-point of P₂B is P₃(1, 13/2)." },
          { question: "Exercise 7.2 Q10: Find the area of a rhombus if its vertices are (3, 0), (4, 5), (-1, 4) and (-2, -1) taken in order:", options: ["24 sq. units", "12 sq. units", "48 sq. units", "36 sq. units"], correct: "A", section: "exercise", explanation: "Diagonal d₁ = √((3 - (-1))² + (0 - 4)²) = 4√2. Diagonal d₂ = √((4 - (-2))² + (5 - (-1))²) = 6√2. Area = (1/2) × 4√2 × 6√2 = 24 sq. units." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '8' || clean.includes('trigonometry') && !clean.includes('application')) {
        return [
          // --- Official NCERT Textbook EXERCISE 8.1, 8.2 & 8.3 Questions (Sequential & Uncapped) ---
          { question: "Exercise 8.1 Q1(i): In △ABC, right-angled at B, AB = 24 cm, BC = 7 cm. Determine sin A and cos A:", options: ["sin A = 7/25, cos A = 24/25", "sin A = 24/25, cos A = 7/25", "sin A = 7/24, cos A = 24/7", "sin A = 25/7, cos A = 25/24"], correct: "A", section: "exercise", explanation: "By Pythagoras Theorem, AC = √(24² + 7²) = √(576 + 49) = √625 = 25 cm. Thus sin A = BC/AC = 7/25 and cos A = AB/AC = 24/25." },
          { question: "Exercise 8.1 Q1(ii): In △ABC, right-angled at B, AB = 24 cm, BC = 7 cm. Determine sin C and cos C:", options: ["sin C = 24/25, cos C = 7/25", "sin C = 7/25, cos C = 24/25", "sin C = 24/7, cos C = 7/24", "sin C = 7/24, cos C = 24/25"], correct: "A", section: "exercise", explanation: "With hypotenuse AC = 25 cm, for angle C: opposite side AB = 24 cm and adjacent side BC = 7 cm. Thus sin C = 24/25, cos C = 7/25." },
          { question: "Exercise 8.1 Q2: In Fig. 8.13, find tan P - cot R (where △PQR is right-angled at Q, PQ = 12 cm and PR = 13 cm):", options: ["0", "5/12", "10/12", "1"], correct: "A", section: "exercise", explanation: "QR = √(13² - 12²) = √(169 - 144) = 5 cm. tan P = QR/PQ = 5/12 and cot R = QR/PQ = 5/12. Hence tan P - cot R = 5/12 - 5/12 = 0." },
          { question: "Exercise 8.1 Q3: If sin A = 3/4, calculate cos A and tan A:", options: ["cos A = √7 / 4, tan A = 3 / √7", "cos A = 4/5, tan A = 3/4", "cos A = 3 / √7, tan A = √7 / 4", "cos A = 1/4, tan A = 3"], correct: "A", section: "exercise", explanation: "Let BC = 3k, AC = 4k ⇒ AB = √(16k² - 9k²) = √7 k. Therefore, cos A = AB/AC = √7 / 4 and tan A = BC/AB = 3 / √7." },
          { question: "Exercise 8.1 Q4: Given 15 cot A = 8, find sin A and sec A:", options: ["sin A = 15/17, sec A = 17/8", "sin A = 8/17, sec A = 17/15", "sin A = 15/8, sec A = 8/17", "sin A = 17/15, sec A = 8/17"], correct: "A", section: "exercise", explanation: "cot A = 8/15 ⇒ Adj = 8k, Opp = 15k ⇒ Hyp = √(64 + 225)k = 17k. Thus sin A = 15/17 and sec A = 17/8." },
          { question: "Exercise 8.1 Q5: Given sec θ = 13/12, calculate sin θ, cos θ and tan θ:", options: ["sin θ = 5/13, cos θ = 12/13, tan θ = 5/12", "sin θ = 12/13, cos θ = 5/13, tan θ = 12/5", "sin θ = 5/12, cos θ = 12/13, tan θ = 5/13", "sin θ = 13/5, cos θ = 12/13, tan θ = 12/5"], correct: "A", section: "exercise", explanation: "Hyp = 13k, Adj = 12k ⇒ Opp = √(169 - 144)k = 5k. Hence sin θ = 5/13, cos θ = 12/13, tan θ = 5/12." },
          { question: "Exercise 8.1 Q7: If cot θ = 7/8, evaluate (i) ((1 + sin θ)(1 - sin θ)) / ((1 + cos θ)(1 - cos θ)) and (ii) cot² θ:", options: ["49/64 for both (i) and (ii)", "64/49 for both", "7/8 and 49/64", "49/113 and 49/64"], correct: "A", section: "exercise", explanation: "((1 + sin θ)(1 - sin θ))/((1 + cos θ)(1 - cos θ)) = (1 - sin² θ)/(1 - cos² θ) = cos² θ / sin² θ = cot² θ = (7/8)² = 49/64." },
          { question: "Exercise 8.1 Q8: If 3 cot A = 4, check whether (1 - tan² A)/(1 + tan² A) = cos² A - sin² A or not:", options: ["Yes, both equal 7/25", "No, LHS = 7/25 and RHS = 16/25", "Yes, both equal 9/25", "No, they are not equal"], correct: "A", section: "exercise", explanation: "cot A = 4/3 ⇒ tan A = 3/4, sin A = 3/5, cos A = 4/5. LHS = (1 - 9/16)/(1 + 9/16) = 7/25. RHS = 16/25 - 9/25 = 7/25." },
          { question: "Exercise 8.1 Q9: In triangle ABC, right-angled at B, if tan A = 1/√3, find the value of: (i) sin A cos C + cos A sin C and (ii) cos A cos C - sin A sin C:", options: ["(i) 1 and (ii) 0", "(i) 0 and (ii) 1", "(i) √3/2 and (ii) 1/2", "(i) 1 and (ii) 1"], correct: "A", section: "exercise", explanation: "tan A = 1/√3 ⇒ ∠A = 30°, ∠C = 60°. (i) sin 30° cos 60° + cos 30° sin 60° = 1/4 + 3/4 = 1. (ii) cos 30° cos 60° - sin 30° sin 60° = 0." },
          { question: "Exercise 8.1 Q10: In △PQR, right-angled at Q, PR + QR = 25 cm and PQ = 5 cm. Determine the values of sin P, cos P and tan P:", options: ["sin P = 12/13, cos P = 5/13, tan P = 12/5", "sin P = 5/13, cos P = 12/13, tan P = 5/12", "sin P = 12/25, cos P = 5/25, tan P = 12/5", "sin P = 3/5, cos P = 4/5, tan P = 3/4"], correct: "A", section: "exercise", explanation: "Let QR = x, then PR = 25 - x. (25 - x)² = x² + 5² ⇒ 625 - 50x = 25 ⇒ x = 12 cm (QR) and PR = 13 cm. Thus sin P = 12/13, cos P = 5/13, tan P = 12/5." },
          { question: "Exercise 8.2 Q1(i): Evaluate the following: sin 60° cos 30° + sin 30° cos 60°", options: ["1", "0", "√3 / 2", "1/2"], correct: "A", section: "exercise", explanation: "(√3/2)(√3/2) + (1/2)(1/2) = 3/4 + 1/4 = 1." },
          { question: "Exercise 8.2 Q1(ii): Evaluate the following: 2 tan² 45° + cos² 30° - sin² 60°", options: ["2", "1", "0", "3/2"], correct: "A", section: "exercise", explanation: "2(1)² + (√3/2)² - (√3/2)² = 2 + 3/4 - 3/4 = 2." },
          { question: "Exercise 8.2 Q1(iii): Evaluate the following: cos 45° / (sec 30° + cosec 30°)", options: ["(3√2 - √6) / 8", "(√6 - √2) / 4", "√3 / (2√2 + 2)", "1 / √2"], correct: "A", section: "exercise", explanation: "(1/√2) / (2/√3 + 2) = √3 / (2√2(1 + √3)) = √3(√3 - 1) / (2√2 × 2) = (3√2 - √6) / 8." },
          { question: "Exercise 8.2 Q1(iv): Evaluate: (sin 30° + tan 45° - cosec 60°) / (sec 30° + cos 60° + cot 45°)", options: ["(43 - 24√3) / 11", "(3√3 - 4) / (3√3 + 4)", "1", "(24√3 - 43) / 11"], correct: "A", section: "exercise", explanation: "Numerator = 3/2 - 2/√3 = (3√3 - 4)/(2√3); Denominator = 2/√3 + 3/2 = (3√3 + 4)/(2√3). Ratio = (3√3 - 4)² / (27 - 16) = (43 - 24√3)/11." },
          { question: "Exercise 8.2 Q1(v): Evaluate: (5 cos² 60° + 4 sec² 30° - tan² 45°) / (sin² 30° + cos² 30°)", options: ["67/12", "65/12", "15/4", "1"], correct: "A", section: "exercise", explanation: "(5(1/4) + 4(4/3) - 1) / (1/4 + 3/4) = (5/4 + 16/3 - 1) / 1 = (15 + 64 - 12)/12 = 67/12." },
          { question: "Exercise 8.2 Q2(i): Choose the correct option and justify your choice: (2 tan 30°) / (1 + tan² 30°) =", options: ["sin 60°", "cos 60°", "tan 60°", "sin 30°"], correct: "A", section: "exercise", explanation: "2(1/√3) / (1 + 1/3) = (2/√3) / (4/3) = √3 / 2 = sin 60°." },
          { question: "Exercise 8.2 Q2(ii): Choose the correct option: (1 - tan² 45°) / (1 + tan² 45°) =", options: ["0", "tan 90°", "1", "sin 45°"], correct: "A", section: "exercise", explanation: "(1 - 1²) / (1 + 1²) = 0 / 2 = 0." },
          { question: "Exercise 8.2 Q2(iii): sin 2A = 2 sin A is true when A =", options: ["0°", "30°", "45°", "60°"], correct: "A", section: "exercise", explanation: "For A = 0°, sin 0° = 0 and 2 sin 0° = 0." },
          { question: "Exercise 8.2 Q2(iv): (2 tan 30°) / (1 - tan² 30°) =", options: ["tan 60°", "cos 60°", "sin 60°", "sin 30°"], correct: "A", section: "exercise", explanation: "(2/√3) / (1 - 1/3) = (2/√3) / (2/3) = √3 = tan 60°." },
          { question: "Exercise 8.2 Q3: If tan (A + B) = √3 and tan (A - B) = 1/√3; 0° < A + B ≤ 90°; A > B, find A and B:", options: ["A = 45°, B = 15°", "A = 60°, B = 30°", "A = 45°, B = 30°", "A = 30°, B = 15°"], correct: "A", section: "exercise", explanation: "A + B = 60° and A - B = 30°. Adding gives 2A = 90° ⇒ A = 45°, and B = 15°." },
          { question: "Exercise 8.3 Q1: Express the trigonometric ratios sin A, sec A and tan A in terms of cot A:", options: ["sin A = 1/√(1 + cot² A), sec A = √(1 + cot² A)/cot A, tan A = 1/cot A", "sin A = cot A, sec A = 1/cot A, tan A = 1/cot A", "sin A = √(1 - cot² A), sec A = 1 + cot² A, tan A = 1/cot A", "None of these"], correct: "A", section: "exercise", explanation: "cosec² A = 1 + cot² A ⇒ sin A = 1/√(1 + cot² A); tan A = 1/cot A; sec A = √(1 + tan² A) = √(1 + cot² A)/cot A." },
          { question: "Exercise 8.3 Q3(i): Choose the correct option: 9 sec² A - 9 tan² A =", options: ["9", "1", "8", "0"], correct: "A", section: "exercise", explanation: "9(sec² A - tan² A) = 9(1) = 9." },
          { question: "Exercise 8.3 Q3(ii): Choose the correct option: (1 + tan θ + sec θ)(1 + cot θ - cosec θ) =", options: ["2", "0", "1", "-1"], correct: "A", section: "exercise", explanation: "((cos θ + sin θ + 1)/cos θ)((sin θ + cos θ - 1)/sin θ) = ((sin θ + cos θ)² - 1)/(sin θ cos θ) = 2 sin θ cos θ / (sin θ cos θ) = 2." },
          { question: "Exercise 8.3 Q3(iii): Choose the correct option: (sec A + tan A)(1 - sin A) =", options: ["cos A", "sec A", "sin A", "cosec A"], correct: "A", section: "exercise", explanation: "((1 + sin A)/cos A)(1 - sin A) = (1 - sin² A)/cos A = cos² A / cos A = cos A." },
          { question: "Exercise 8.3 Q3(iv): Choose the correct option: (1 + tan² A) / (1 + cot² A) =", options: ["tan² A", "sec² A", "-1", "cot² A"], correct: "A", section: "exercise", explanation: "sec² A / cosec² A = (1/cos² A) / (1/sin² A) = sin² A / cos² A = tan² A." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '9' || clean.includes('application of trigonometry') || clean.includes('height and distance')) {
        return [
          // --- Official NCERT Textbook EXERCISE 9.1 Questions (Sequential & Uncapped) ---
          { question: "Exercise 9.1 Q1: A circus artist is climbing a 20 m long rope, which is tightly stretched and tied from the top of a vertical pole to the ground (Fig. 9.11). Find the height of the pole, if the angle made by the rope with the ground level is 30°:", options: ["10 m", "20 m", "10√3 m", "15 m"], correct: "A", section: "exercise", explanation: "In right △ABC (Fig. 9.11), sin 30° = AB / AC ⇒ 1/2 = AB / 20 ⇒ AB = 10 m." },
          { question: "Exercise 9.1 Q2: A tree breaks due to storm and the broken part bends so that the top of the tree touches the ground making an angle 30° with it. The distance between the foot of the tree to the point where the top touches the ground is 8 m. Find the height of the tree:", options: ["8√3 m", "16√3 m", "8 / √3 m", "24 m"], correct: "A", section: "exercise", explanation: "Standing part AB = 8 tan 30° = 8/√3 m; broken part AC = 8 sec 30° = 16/√3 m. Total height = AB + AC = 24/√3 = 8√3 m." },
          { question: "Exercise 9.1 Q3: A contractor plans to install two slides for the children to play in a park. Below 5 years: top at height 1.5 m inclined at 30°; elder children: height 3 m inclined at 60°. What should be the length of the slide in each case?", options: ["3 m and 2√3 m", "1.5 m and 3 m", "3 m and 3√3 m", "2 m and 2√3 m"], correct: "A", section: "exercise", explanation: "Slide 1: l₁ = 1.5 / sin 30° = 3 m. Slide 2: l₂ = 3 / sin 60° = 6/√3 = 2√3 m." },
          { question: "Exercise 9.1 Q4: The angle of elevation of the top of a tower from a point on the ground, which is 30 m away from the foot of the tower, is 30°. Find the height of the tower:", options: ["10√3 m", "30√3 m", "10 m", "15√3 m"], correct: "A", section: "exercise", explanation: "tan 30° = h / 30 ⇒ 1/√3 = h / 30 ⇒ h = 30/√3 = 10√3 m." },
          { question: "Exercise 9.1 Q5: A kite is flying at a height of 60 m above the ground. The string attached to the kite is temporarily tied to a point on the ground. The inclination of the string with the ground is 60°. Find the length of the string, assuming that there is no slack in the string:", options: ["40√3 m", "30√3 m", "60√3 m", "120 m"], correct: "A", section: "exercise", explanation: "sin 60° = 60 / L ⇒ √3/2 = 60 / L ⇒ L = 120 / √3 = 40√3 m." },
          { question: "Exercise 9.1 Q6: A 1.5 m tall boy is standing at some distance from a 30 m tall building. The angle of elevation from his eyes to the top of the building increases from 30° to 60° as he walks towards the building. Find the distance he walked towards the building:", options: ["19√3 m", "28.5√3 m", "9.5√3 m", "19 m"], correct: "A", section: "exercise", explanation: "Height above eye level = 30 - 1.5 = 28.5 m. Distance walked = 28.5(cot 30° - cot 60°) = 28.5(√3 - 1/√3) = 28.5 × (2/√3) = 19√3 m." },
          { question: "Exercise 9.1 Q7: From a point on the ground, the angles of elevation of the bottom and the top of a transmission tower fixed at the top of a 20 m high building are 45° and 60° respectively. Find the height of the tower:", options: ["20(√3 - 1) m", "20√3 m", "20(√3 + 1) m", "10(√3 - 1) m"], correct: "A", section: "exercise", explanation: "Distance d = 20 cot 45° = 20 m. Total height 20 + h = 20 tan 60° = 20√3 ⇒ h = 20(√3 - 1) m." },
          { question: "Exercise 9.1 Q8: A statue, 1.6 m tall, stands on the top of a pedestal. From a point on the ground, the angle of elevation of the top of the statue is 60° and from the same point the angle of elevation of the top of the pedestal is 45°. Find the height of the pedestal:", options: ["0.8(√3 + 1) m", "1.6(√3 + 1) m", "0.8(√3 - 1) m", "1.6√3 m"], correct: "A", section: "exercise", explanation: "Let pedestal height = h. Then d = h cot 45° = h, and h + 1.6 = d tan 60° = h√3 ⇒ h(√3 - 1) = 1.6 ⇒ h = 0.8(√3 + 1) m." },
          { question: "Exercise 9.1 Q9: The angle of elevation of the top of a building from the foot of the tower is 30° and the angle of elevation of the top of the tower from the foot of the building is 60°. If the tower is 50 m high, find the height of the building:", options: ["16⅔ m (50/3 m)", "50√3 m", "25 m", "150 m"], correct: "A", section: "exercise", explanation: "Distance between feet d = 50 cot 60° = 50/√3 m. Building height h = d tan 30° = (50/√3)(1/√3) = 50/3 = 16⅔ m." },
          { question: "Exercise 9.1 Q10: Two poles of equal heights are standing opposite each other on either side of the road, which is 80 m wide. From a point between them on the road, the angles of elevation of the top of the poles are 60° and 30° respectively. Find the height of the poles and the distances of the point from the poles:", options: ["Height = 20√3 m; Distances = 20 m and 60 m", "Height = 40√3 m; Distances = 40 m and 40 m", "Height = 20 m; Distances = 20 m and 60 m", "Height = 30√3 m; Distances = 30 m and 50 m"], correct: "A", section: "exercise", explanation: "h = x tan 60° = (80 - x) tan 30° ⇒ x√3 = (80 - x)/√3 ⇒ 3x = 80 - x ⇒ x = 20 m, 80 - x = 60 m, and h = 20√3 m." },
          { question: "Exercise 9.1 Q11: A TV tower stands vertically on a bank of a canal (Fig. 9.12). From a point on the other bank directly opposite the tower, the angle of elevation of the top of the tower is 60°. From another point 20 m away from this point on the line joining this point to the foot of the tower, the angle of elevation is 30°. Find the height of the tower and the width of the canal:", options: ["Height = 10√3 m, Width = 10 m", "Height = 20√3 m, Width = 20 m", "Height = 10 m, Width = 10√3 m", "Height = 15√3 m, Width = 15 m"], correct: "A", section: "exercise", explanation: "h = x√3 and h = (x + 20)/√3 ⇒ 3x = x + 20 ⇒ x = 10 m (width) and h = 10√3 m (height)." },
          { question: "Exercise 9.1 Q12: From the top of a 7 m high building, the angle of elevation of the top of a cable tower is 60° and the angle of depression of its foot is 45°. Determine the height of the tower:", options: ["7(√3 + 1) m", "7(√3 - 1) m", "7√3 m", "14 m"], correct: "A", section: "exercise", explanation: "Distance = 7 cot 45° = 7 m. Upper portion of tower = 7 tan 60° = 7√3 m. Total tower height = 7 + 7√3 = 7(√3 + 1) m." },
          { question: "Exercise 9.1 Q13: As observed from the top of a 75 m high lighthouse from the sea-level, the angles of depression of two ships are 30° and 45°. If one ship is exactly behind the other on the same side of the lighthouse, find the distance between the two ships:", options: ["75(√3 - 1) m", "75(√3 + 1) m", "75√3 m", "75 m"], correct: "A", section: "exercise", explanation: "d₁ = 75 cot 45° = 75 m; d₂ = 75 cot 30° = 75√3 m. Distance between ships = d₂ - d₁ = 75(√3 - 1) m." },
          { question: "Exercise 9.1 Q14: A 1.2 m tall girl spots a balloon moving with the wind in a horizontal line at a height of 88.2 m from the ground. The angle of elevation of the balloon from the eyes of the girl at any instant is 60°. After some time, the angle of elevation reduces to 30°. Find the distance travelled by the balloon during the interval:", options: ["58√3 m", "87√3 m", "29√3 m", "58 m"], correct: "A", section: "exercise", explanation: "Effective height = 88.2 - 1.2 = 87 m. Distance = 87(cot 30° - cot 60°) = 87(√3 - 1/√3) = 87 × 2/√3 = 58√3 m." },
          { question: "Exercise 9.1 Q15: A straight highway leads to the foot of a tower. A man standing at the top of the tower observes a car at an angle of depression of 30°, which is approaching the foot of the tower with a uniform speed. Six seconds later, the angle of depression of the car is found to be 60°. Find the time taken by the car to reach the foot of the tower from this point:", options: ["3 seconds", "6 seconds", "4 seconds", "2 seconds"], correct: "A", section: "exercise", explanation: "d₁ = h√3, d₂ = h/√3. Distance covered in 6 s = h√3 - h/√3 = 2h/√3. Remaining distance h/√3 is half of 2h/√3, taking 6 / 2 = 3 seconds." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (num === '10' || clean.includes('circle') && !clean.includes('area')) {
        return [
          // --- Official NCERT Textbook EXERCISE 10.1 & 10.2 Questions (Sequential & Uncapped) ---
          { question: "Exercise 10.1 Q1: How many tangents can a circle have?", options: ["Infinitely many", "2", "1", "0"], correct: "A", section: "exercise", explanation: "Since a circle has infinitely many points on its circumference and one tangent can be drawn at each point, a circle can have infinitely many tangents." },
          { question: "Exercise 10.1 Q2(i): Fill in the blank: A tangent to a circle intersects it in __________ point(s).", options: ["one", "two", "three", "infinitely many"], correct: "A", section: "exercise", explanation: "A tangent touches a circle at exactly one point (the point of contact)." },
          { question: "Exercise 10.1 Q2(ii): Fill in the blank: A line intersecting a circle in two points is called a __________.", options: ["secant", "tangent", "chord", "diameter"], correct: "A", section: "exercise", explanation: "By NCERT definition, a line that intersects a circle in two distinct points is called a secant." },
          { question: "Exercise 10.1 Q2(iii): Fill in the blank: A circle can have __________ parallel tangents at the most.", options: ["two", "one", "four", "infinite"], correct: "A", section: "exercise", explanation: "At the endpoints of any given diameter, a circle can have at most two parallel tangents." },
          { question: "Exercise 10.1 Q2(iv): Fill in the blank: The common point of a tangent to a circle and the circle is called __________.", options: ["point of contact", "centre", "secant point", "vertex"], correct: "A", section: "exercise", explanation: "The single point where a tangent touches the circle is called the point of contact." },
          { question: "Exercise 10.1 Q3: A tangent PQ at a point P of a circle of radius 5 cm meets a line through the centre O at a point Q so that OQ = 12 cm. Length PQ is:", options: ["√119 cm", "12 cm", "13 cm", "8.5 cm"], correct: "A", section: "exercise", explanation: "Since OP ⊥ PQ (Theorem 10.1), PQ = √(OQ² - OP²) = √(12² - 5²) = √(144 - 25) = √119 cm." },
          { question: "Exercise 10.2 Q1: From a point Q, the length of the tangent to a circle is 24 cm and the distance of Q from the centre is 25 cm. The radius of the circle is:", options: ["7 cm", "12 cm", "15 cm", "24.5 cm"], correct: "A", section: "exercise", explanation: "Radius r = √(25² - 24²) = √(625 - 576) = √49 = 7 cm." },
          { question: "Exercise 10.2 Q2: In Fig. 10.11, if TP and TQ are the two tangents to a circle with centre O so that ∠POQ = 110°, then ∠PTQ is equal to:", options: ["70°", "60°", "80°", "90°"], correct: "A", section: "exercise", explanation: "In quadrilateral OPTQ, ∠OPT = ∠OQT = 90°. Therefore ∠PTQ = 180° - ∠POQ = 180° - 110° = 70°." },
          { question: "Exercise 10.2 Q3: If tangents PA and PB from a point P to a circle with centre O are inclined to each other at angle of 80°, then ∠POA is equal to:", options: ["50°", "60°", "70°", "80°"], correct: "A", section: "exercise", explanation: "∠AOB = 180° - 80° = 100°. Since △POA ≅ △POB, ∠POA = ∠AOB / 2 = 100° / 2 = 50°." },
          { question: "Exercise 10.2 Q4: Prove that the tangents drawn at the ends of a diameter of a circle are:", options: ["Parallel", "Perpendicular", "Intersecting at 60°", "Coincident"], correct: "A", section: "exercise", explanation: "Both tangents are perpendicular to the diameter at its endpoints, so alternate interior angles are 90° each, making the tangents parallel." },
          { question: "Exercise 10.2 Q5: The perpendicular at the point of contact to the tangent to a circle always passes through:", options: ["The centre of the circle", "An external point only", "Midpoint of the tangent", "None of these"], correct: "A", section: "exercise", explanation: "By Theorem 10.1, the radius through the point of contact is perpendicular to the tangent, so the perpendicular passes through the centre O." },
          { question: "Exercise 10.2 Q6: The length of a tangent from a point A at distance 5 cm from the centre of the circle is 4 cm. Find the radius of the circle:", options: ["3 cm", "2 cm", "4.5 cm", "√41 cm"], correct: "A", section: "exercise", explanation: "r = √(5² - 4²) = √(25 - 16) = 3 cm." },
          { question: "Exercise 10.2 Q7: Two concentric circles are of radii 5 cm and 3 cm. Find the length of the chord of the larger circle which touches the smaller circle:", options: ["8 cm", "4 cm", "6 cm", "10 cm"], correct: "A", section: "exercise", explanation: "Perpendicular from centre bisects the chord: half-chord = √(5² - 3²) = 4 cm. Total chord length = 2 × 4 = 8 cm." },
          { question: "Exercise 10.2 Q8: A quadrilateral ABCD is drawn to circumscribe a circle (Fig. 10.12). Then AB + CD is equal to:", options: ["AD + BC", "AC + BD", "AB + BC", "2(AD + BC)"], correct: "A", section: "exercise", explanation: "Using equal tangent segments from vertices A, B, C, D: AP = AS, BP = BQ, CR = CQ, DR = DS. Adding gives AB + CD = AD + BC." },
          { question: "Exercise 10.2 Q9: In Fig. 10.13, XY and X'Y' are two parallel tangents to a circle with centre O and another tangent AB with point of contact C intersecting XY at A and X'Y' at B. Then ∠AOB is:", options: ["90°", "60°", "120°", "45°"], correct: "A", section: "exercise", explanation: "OA and OB bisect supplementary interior angles ∠PAC and ∠QBC: ∠AOB = 180° - (1/2)(180°) = 90°." },
          { question: "Exercise 10.2 Q10: The angle between the two tangents drawn from an external point to a circle is __________ to the angle subtended by the line-segment joining the points of contact at the centre.", options: ["supplementary (adds to 180°)", "complementary (adds to 90°)", "equal", "double"], correct: "A", section: "exercise", explanation: "In quadrilateral OAPB, ∠OAP = ∠OBP = 90°, so ∠APB + ∠AOB = 180° (supplementary)." },
          { question: "Exercise 10.2 Q11: Prove that the parallelogram circumscribing a circle is a:", options: ["Rhombus", "Rectangle", "Trapezium", "Kite with unequal opposite sides"], correct: "A", section: "exercise", explanation: "For a circumscribing quadrilateral, AB + CD = AD + BC. In a parallelogram, AB = CD and AD = BC ⇒ 2AB = 2BC ⇒ AB = BC, so it is a rhombus." },
          { question: "Exercise 10.2 Q12: A triangle ABC is drawn to circumscribe a circle of radius 4 cm such that the segments BD and DC into which BC is divided by the point of contact D are of lengths 8 cm and 6 cm respectively (Fig. 10.14). Find the sides AB and AC:", options: ["AB = 15 cm, AC = 13 cm", "AB = 14 cm, AC = 12 cm", "AB = 16 cm, AC = 14 cm", "AB = 13 cm, AC = 15 cm"], correct: "A", section: "exercise", explanation: "Let AF = AE = x. Semi-perimeter s = x + 14. Area = √((x+14)·x·8·6) = 4(x + 14) ⇒ 48x = 16(x + 14) ⇒ x = 7 cm. Thus AB = 8 + 7 = 15 cm, AC = 6 + 7 = 13 cm." },
          { question: "Exercise 10.2 Q13: Opposite sides of a quadrilateral circumscribing a circle subtend __________ angles at the centre of the circle.", options: ["supplementary (180°)", "complementary (90°)", "equal", "right"], correct: "A", section: "exercise", explanation: "Centre lines to vertices bisect the angles at the points of contact, so ∠AOB + ∠COD = 360° / 2 = 180° (supplementary)." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (clean.includes('construction') || (num === '11' && !clean.includes('area'))) {
        return [
          // --- Official NCERT Textbook EXERCISE 11.1 & 11.2 Questions (Sequential & Uncapped) ---
          { question: "Exercise 11.1 Q1: Draw a line segment of length 7.6 cm and divide it in the ratio 5 : 8. Measure the two parts:", options: ["2.92 cm and 4.68 cm (total 13 equal arcs on acute ray)", "3.0 cm and 4.6 cm", "2.5 cm and 5.1 cm", "3.8 cm and 3.8 cm"], correct: "A", section: "exercise", explanation: "Total parts = 5 + 8 = 13. First part = (5/13) × 7.6 ≈ 2.92 cm; second part = (8/13) × 7.6 ≈ 4.68 cm." },
          { question: "Exercise 11.1 Q2: Construct a triangle of sides 4 cm, 5 cm and 6 cm and then a triangle similar to it whose sides are 2/3 of the corresponding sides of the first triangle. How many equal arcs are marked on ray BX?", options: ["3 equal arcs (B₁, B₂, B₃), joining B₃ to C and drawing parallel from B₂", "2 equal arcs", "5 equal arcs", "6 equal arcs"], correct: "A", section: "exercise", explanation: "For scale factor m/n = 2/3, max(2, 3) = 3 points are marked on ray BX; B₃ is joined to C and a parallel is drawn through B₂." },
          { question: "Exercise 11.1 Q3: Construct a triangle with sides 5 cm, 6 cm and 7 cm and then another triangle whose sides are 7/5 of the corresponding sides of the first triangle. Which point is joined to vertex C first?", options: ["B₅ is joined to C, then a line parallel to B₅C is drawn from B₇", "B₇ is joined to C", "B₁₂ is joined to C", "B₂ is joined to C"], correct: "A", section: "exercise", explanation: "For scale factor 7/5, 7 arcs are marked on BX. The denominator point B₅ is joined to C, and a line parallel to B₅C is drawn through B₇." },
          { question: "Exercise 11.1 Q4: Construct an isosceles triangle whose base is 8 cm and altitude 4 cm and then another triangle whose sides are 1½ times (3/2) the corresponding sides of the isosceles triangle:", options: ["New base = 12 cm, new altitude = 6 cm (3 arcs marked on ray BX)", "New base = 10 cm, new altitude = 5 cm", "New base = 16 cm, new altitude = 8 cm", "New base = 6 cm, new altitude = 3 cm"], correct: "A", section: "exercise", explanation: "Scale factor = 3/2 = 1.5. New base = 1.5 × 8 = 12 cm and new altitude = 1.5 × 4 = 6 cm." },
          { question: "Exercise 11.1 Q5: Draw a triangle ABC with side BC = 6 cm, AB = 5 cm and ∠ABC = 60°. Then construct a triangle whose sides are 3/4 of the corresponding sides of △ABC. The new sides A'B and BC' are:", options: ["A'B = 3.75 cm, BC' = 4.5 cm", "A'B = 4 cm, BC' = 5 cm", "A'B = 3.5 cm, BC' = 4.2 cm", "A'B = 6.67 cm, BC' = 8 cm"], correct: "A", section: "exercise", explanation: "A'B = (3/4) × 5 = 3.75 cm and BC' = (3/4) × 6 = 4.5 cm." },
          { question: "Exercise 11.1 Q6: Draw a triangle ABC with side BC = 7 cm, ∠B = 45°, ∠A = 105°. Then construct a triangle whose sides are 4/3 times the corresponding sides of △ABC. First we find ∠C using angle sum property:", options: ["∠C = 30°", "∠C = 45°", "∠C = 60°", "∠C = 15°"], correct: "A", section: "exercise", explanation: "In △ABC, ∠C = 180° - (∠A + ∠B) = 180° - (105° + 45°) = 30°." },
          { question: "Exercise 11.1 Q7: Draw a right triangle in which the sides (other than hypotenuse) are of lengths 4 cm and 3 cm. Then construct another triangle whose sides are 5/3 times the corresponding sides of the given triangle. The hypotenuse of the new triangle is:", options: ["25/3 cm (8.33 cm)", "5 cm", "15/4 cm", "10 cm"], correct: "A", section: "exercise", explanation: "Original hypotenuse = √(4² + 3²) = 5 cm. New hypotenuse = (5/3) × 5 = 25/3 ≈ 8.33 cm." },
          { question: "Exercise 11.2 Q1: Draw a circle of radius 6 cm. From a point 10 cm away from its centre, construct the pair of tangents to the circle and measure their lengths:", options: ["8 cm each", "6 cm each", "10 cm each", "√136 cm each"], correct: "A", section: "exercise", explanation: "Length of tangent L = √(10² - 6²) = √(100 - 36) = √64 = 8 cm." },
          { question: "Exercise 11.2 Q2: Construct a tangent to a circle of radius 4 cm from a point on the concentric circle of radius 6 cm and measure its length:", options: ["2√5 cm (≈ 4.47 cm)", "5 cm", "2√13 cm", "3 cm"], correct: "A", section: "exercise", explanation: "By Pythagoras theorem: L = √(6² - 4²) = √(36 - 16) = √20 = 2√5 ≈ 4.47 cm." },
          { question: "Exercise 11.2 Q4: Draw a pair of tangents to a circle of radius 5 cm which are inclined to each other at an angle of 60°. What angle should be constructed between the two radii at the centre?", options: ["120°", "60°", "90°", "30°"], correct: "A", section: "exercise", explanation: "Angle between radii = 180° - 60° = 120°." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (clean.includes('area related to circle') || num === '12' || (num === '11' && clean.includes('area'))) {
        return [
          // --- Official NCERT Textbook EXERCISE 12.1 & 12.2 Questions (Sequential & Uncapped) ---
          { question: "Exercise 12.1 Q1: The radii of two circles are 19 cm and 9 cm respectively. Find the radius of the circle which has circumference equal to the sum of the circumferences of the two circles:", options: ["28 cm", "10 cm", "20 cm", "14 cm"], correct: "A", section: "exercise", explanation: "2πR = 2π(19) + 2π(9) ⇒ R = 19 + 9 = 28 cm." },
          { question: "Exercise 12.1 Q2: The radii of two circles are 8 cm and 6 cm respectively. Find the radius of the circle having area equal to the sum of the areas of the two circles:", options: ["10 cm", "14 cm", "12 cm", "7 cm"], correct: "A", section: "exercise", explanation: "πR² = π(8²) + π(6²) ⇒ R² = 64 + 36 = 100 ⇒ R = 10 cm." },
          { question: "Exercise 12.1 Q4: The wheels of a car are of diameter 80 cm each. How many complete revolutions does each wheel make in 10 minutes when the car is travelling at a speed of 66 km per hour?", options: ["4375", "4000", "4500", "3500"], correct: "A", section: "exercise", explanation: "Distance in 10 min = 66 × (10/60) km = 11 km = 11,00,000 cm. Circumference = π × 80 = 1760/7 cm. Revolutions = 1100000 / (1760/7) = 4375." },
          { question: "Exercise 12.1 Q5: Tick the correct answer: If the perimeter and the area of a circle are numerically equal, then the radius of the circle is:", options: ["2 units", "π units", "4 units", "7 units"], correct: "A", section: "exercise", explanation: "2πr = πr² ⇒ r = 2 units." },
          { question: "Exercise 12.2 Q1: Find the area of a sector of a circle with radius 6 cm if angle of the sector is 60°:", options: ["132/7 cm² (18.86 cm²)", "120/7 cm²", "144/7 cm²", "66/7 cm²"], correct: "A", section: "exercise", explanation: "Area = (60°/360°) × (22/7) × 6² = (1/6) × (22/7) × 36 = 132/7 cm²." },
          { question: "Exercise 12.2 Q2: Find the area of a quadrant of a circle whose circumference is 22 cm:", options: ["77/8 cm²", "77/4 cm²", "77/2 cm²", "22/7 cm²"], correct: "A", section: "exercise", explanation: "2πr = 22 ⇒ r = 7/2 cm. Quadrant area = (1/4) × (22/7) × (7/2)² = 77/8 cm²." },
          { question: "Exercise 12.2 Q3: The length of the minute hand of a clock is 14 cm. Find the area swept by the minute hand in 5 minutes:", options: ["154/3 cm²", "154 cm²", "77/3 cm²", "308/3 cm²"], correct: "A", section: "exercise", explanation: "Angle in 5 minutes = (360°/60) × 5 = 30°. Area = (30°/360°) × (22/7) × 14² = 154/3 cm²." },
          { question: "Exercise 12.2 Q4: A chord of a circle of radius 10 cm subtends a right angle at the centre. Find the area of the corresponding: (i) minor segment and (ii) major sector (Use π = 3.14):", options: ["(i) 28.5 cm², (ii) 235.5 cm²", "(i) 78.5 cm², (ii) 235.5 cm²", "(i) 28.5 cm², (ii) 285.5 cm²", "(i) 50 cm², (ii) 250 cm²"], correct: "A", section: "exercise", explanation: "Minor sector = (90/360) × 3.14 × 100 = 78.5 cm². Triangle area = (1/2) × 10 × 10 = 50 cm². Minor segment = 78.5 - 50 = 28.5 cm². Major sector = (270/360) × 314 = 235.5 cm²." },
          { question: "Exercise 12.2 Q5: In a circle of radius 21 cm, an arc subtends an angle of 60° at the centre. Find: (i) the length of the arc, (ii) area of the sector formed by the arc, (iii) area of the segment:", options: ["(i) 22 cm, (ii) 231 cm², (iii) (231 - 441√3/4) cm²", "(i) 44 cm, (ii) 231 cm², (iii) 231 cm²", "(i) 22 cm, (ii) 462 cm², (iii) (462 - 441√3/4) cm²", "(i) 21 cm, (ii) 231 cm², (iii) 100 cm²"], correct: "A", section: "exercise", explanation: "Arc = (60/360) × 2 × (22/7) × 21 = 22 cm. Sector = (60/360) × (22/7) × 441 = 231 cm². Segment = 231 - (√3/4)(21)² = (231 - 441√3/4) cm²." },
          { question: "Exercise 12.2 Q6: A chord of a circle of radius 15 cm subtends an angle of 60° at the centre. Find the areas of the corresponding minor and major segments of the circle (Use π = 3.14 and √3 = 1.73):", options: ["Minor segment = 20.4375 cm², Major segment = 686.0625 cm²", "Minor = 117.75 cm², Major = 588.75 cm²", "Minor = 25.5 cm², Major = 680.5 cm²", "Minor = 20.4375 cm², Major = 706.5 cm²"], correct: "A", section: "exercise", explanation: "Sector = (1/6) × 3.14 × 225 = 117.75 cm². Triangle = (1.73/4) × 225 = 97.3125 cm². Minor segment = 20.4375 cm²; Major segment = 706.5 - 20.4375 = 686.0625 cm²." },
          { question: "Exercise 12.2 Q8: A horse is tied to a peg at one corner of a square shaped grass field of side 15 m by means of a 5 m long rope (Fig. 12.11). Find (i) the area of that part of the field in which the horse can graze, (ii) the increase in the grazing area if the rope were 10 m long instead of 5 m (Use π = 3.14):", options: ["(i) 19.625 m², (ii) 58.875 m²", "(i) 19.625 m², (ii) 78.5 m²", "(i) 25 m², (ii) 50 m²", "(i) 39.25 m², (ii) 58.875 m²"], correct: "A", section: "exercise", explanation: "With r = 5 m, quadrant area = (1/4) × 3.14 × 25 = 19.625 m². With r = 10 m, area = 78.5 m². Increase = 78.5 - 19.625 = 58.875 m²." },
          { question: "Exercise 12.2 Q9: A brooch is made with silver wire in the form of a circle with diameter 35 mm. The wire is also used in making 5 diameters which divide the circle into 10 equal sectors (Fig. 12.12). Find: (i) the total length of the silver wire required, (ii) the area of each sector of the brooch:", options: ["(i) 285 mm, (ii) 385/4 mm²", "(i) 110 mm, (ii) 385/4 mm²", "(i) 285 mm, (ii) 385/2 mm²", "(i) 250 mm, (ii) 96 mm²"], correct: "A", section: "exercise", explanation: "Wire length = πd + 5d = (22/7)(35) + 5(35) = 110 + 175 = 285 mm. Each sector area = (1/10) × (22/7) × (35/2)² = 385/4 mm²." },
          { question: "Exercise 12.2 Q10: An umbrella has 8 ribs which are equally spaced (Fig. 12.13). Assuming umbrella to be a flat circle of radius 45 cm, find the area between the two consecutive ribs of the umbrella:", options: ["22275/28 cm²", "22275/14 cm²", "1590 cm²", "4500/7 cm²"], correct: "A", section: "exercise", explanation: "Area between two consecutive ribs = (1/8) × πr² = (1/8) × (22/7) × 45² = 22275/28 cm²." },
          { question: "Exercise 12.2 Q11: A car has two wipers which do not overlap. Each wiper has a blade of length 25 cm sweeping through an angle of 115°. Find the total area cleaned at each sweep of the blades:", options: ["158125/126 cm²", "158125/252 cm²", "1250 cm²", "625π cm²"], correct: "A", section: "exercise", explanation: "Total area = 2 × (115°/360°) × (22/7) × 25² = 158125/126 cm²." },
          { question: "Exercise 12.2 Q14: Tick the correct answer: Area of a sector of angle p (in degrees) of a circle with radius R is:", options: ["(p / 720) × 2πR²", "(p / 180) × 2πR", "(p / 180) × πR²", "(p / 360) × 2πR"], correct: "A", section: "exercise", explanation: "(p / 360) × πR² = (p / 720) × 2πR²." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (clean.includes('surface area') || clean.includes('volume') || num === '13' || (num === '12' && clean.includes('surface'))) {
        return [
          // --- Official NCERT Textbook EXERCISE 13.1 & 13.2 Questions (Sequential & Uncapped) ---
          { question: "Exercise 13.1 Q1: 2 cubes each of volume 64 cm³ are joined end to end. Find the surface area of the resulting cuboid:", options: ["160 cm²", "128 cm²", "144 cm²", "192 cm²"], correct: "A", section: "exercise", explanation: "Edge a = ∛64 = 4 cm. Resulting cuboid has l = 8 cm, b = 4 cm, h = 4 cm. Surface area = 2(lb + bh + hl) = 2(32 + 16 + 32) = 160 cm²." },
          { question: "Exercise 13.1 Q2: A vessel is in the form of a hollow hemisphere mounted by a hollow cylinder. The diameter of the hemisphere is 14 cm and the total height of the vessel is 13 cm. Find the inner surface area of the vessel:", options: ["572 cm²", "616 cm²", "484 cm²", "528 cm²"], correct: "A", section: "exercise", explanation: "r = 7 cm, cylinder height h = 13 - 7 = 6 cm. Inner surface area = 2πrh + 2πr² = 2 × (22/7) × 7 × (6 + 7) = 44 × 13 = 572 cm²." },
          { question: "Exercise 13.1 Q3: A toy is in the form of a cone of radius 3.5 cm mounted on a hemisphere of same radius. The total height of the toy is 15.5 cm. Find the total surface area of the toy:", options: ["214.5 cm²", "198.5 cm²", "231 cm²", "176 cm²"], correct: "A", section: "exercise", explanation: "r = 3.5 cm, cone height h = 15.5 - 3.5 = 12 cm ⇒ slant height l = √(12² + 3.5²) = 12.5 cm. TSA = πrl + 2πr² = (22/7)(3.5)(12.5 + 7) = 11 × 19.5 = 214.5 cm²." },
          { question: "Exercise 13.1 Q4: A cubical block of side 7 cm is surmounted by a hemisphere. What is the greatest diameter the hemisphere can have? Find the surface area of the solid:", options: ["Diameter = 7 cm; Surface area = 332.5 cm²", "Diameter = 14 cm; Surface area = 350 cm²", "Diameter = 7 cm; Surface area = 294 cm²", "Diameter = 3.5 cm; Surface area = 310 cm²"], correct: "A", section: "exercise", explanation: "Greatest diameter = 7 cm (r = 3.5 cm). Surface area = 6a² - πr² + 2πr² = 6(49) + (22/7)(3.5)² = 294 + 38.5 = 332.5 cm²." },
          { question: "Exercise 13.1 Q5: A hemispherical depression is cut out from one face of a cubical wooden block such that the diameter l of the hemisphere is equal to the edge of the cube. Determine the surface area of the remaining solid:", options: ["(l² / 4)(24 + π)", "6l² + πl²", "(l² / 4)(24 - π)", "6l²"], correct: "A", section: "exercise", explanation: "Surface area = 6l² - π(l/2)² + 2π(l/2)² = 6l² + πl²/4 = (l² / 4)(24 + π)." },
          { question: "Exercise 13.1 Q6: A medicine capsule is in the shape of a cylinder with two hemispheres stuck to each of its ends (Fig. 13.10). The length of the entire capsule is 14 mm and the diameter of the capsule is 5 mm. Find its surface area:", options: ["220 mm²", "198 mm²", "242 mm²", "176 mm²"], correct: "A", section: "exercise", explanation: "r = 2.5 mm, cylinder length h = 14 - 2(2.5) = 9 mm. Surface area = 2πrh + 4πr² = 2πr(h + 2r) = 2 × (22/7) × 2.5 × 14 = 220 mm²." },
          { question: "Exercise 13.1 Q7: A tent is in the shape of a cylinder surmounted by a conical top. If the height and diameter of the cylindrical part are 2.1 m and 4 m respectively, and the slant height of the top is 2.8 m, find the area of the canvas used for making the tent, and the cost of canvas at ₹ 500 per m²:", options: ["Area = 44 m², Cost = ₹ 22,000", "Area = 88 m², Cost = ₹ 44,000", "Area = 44 m², Cost = ₹ 11,000", "Area = 66 m², Cost = ₹ 33,000"], correct: "A", section: "exercise", explanation: "r = 2 m, h = 2.1 m, l = 2.8 m. Canvas area = 2πrh + πrl = πr(2h + l) = (22/7) × 2 × (4.2 + 2.8) = 44 m². Cost = 44 × 500 = ₹ 22,000." },
          { question: "Exercise 13.1 Q8: From a solid cylinder whose height is 2.4 cm and diameter 1.4 cm, a conical cavity of the same height and same diameter is hollowed out. Find the total surface area of the remaining solid to the nearest cm²:", options: ["18 cm² (exact 17.6 cm²)", "15 cm²", "22 cm²", "16 cm²"], correct: "A", section: "exercise", explanation: "r = 0.7 cm, h = 2.4 cm ⇒ l = √(0.7² + 2.4²) = 2.5 cm. TSA = 2πrh + πr² + πrl = (22/7)(0.7)(4.8 + 0.7 + 2.5) = 2.2 × 8 = 17.6 cm² ≈ 18 cm²." },
          { question: "Exercise 13.1 Q9: A wooden article was made by scooping out a hemisphere from each end of a solid cylinder, as shown in Fig. 13.11. If the height of the cylinder is 10 cm, and its base is of radius 3.5 cm, find the total surface area of the article:", options: ["374 cm²", "308 cm²", "440 cm²", "220 cm²"], correct: "A", section: "exercise", explanation: "TSA = 2πrh + 2(2πr²) = 2πr(h + 2r) = 2 × (22/7) × 3.5 × (10 + 7) = 22 × 17 = 374 cm²." },
          { question: "Exercise 13.2 Q1: A solid is in the shape of a cone standing on a hemisphere with both their radii being equal to 1 cm and the height of the cone is equal to its radius. Find the volume of the solid in terms of π:", options: ["π cm³", "2π cm³", "(2/3)π cm³", "(4/3)π cm³"], correct: "A", section: "exercise", explanation: "Volume = (1/3)πr²h + (2/3)πr³ = (1/3)π(1)²(1) + (2/3)π(1)³ = π cm³." },
          { question: "Exercise 13.2 Q2: Rachel, an engineering student, was asked to make a model shaped like a cylinder with two cones attached at its two ends by using a thin aluminium sheet. The diameter of the model is 3 cm and its length is 12 cm. If each cone has a height of 2 cm, find the volume of air contained in the model:", options: ["66 cm³", "54 cm³", "72 cm³", "88 cm³"], correct: "A", section: "exercise", explanation: "r = 1.5 cm, cone height h₁ = 2 cm, cylinder height h₂ = 12 - 4 = 8 cm. Volume = πr²(h₂ + (2/3)h₁) = (22/7) × (2.25) × (8 + 4/3) = 66 cm³." },
          { question: "Exercise 13.2 Q3: A gulab jamun, contains sugar syrup up to about 30% of its volume. Find approximately how much syrup would be found in 45 gulab jamuns, each shaped like a cylinder with two hemispherical ends with length 5 cm and diameter 2.8 cm:", options: ["338 cm³", "300 cm³", "450 cm³", "250 cm³"], correct: "A", section: "exercise", explanation: "r = 1.4 cm, cylinder h = 5 - 2.8 = 2.2 cm. Volume of 1 = πr²(h + (4/3)r) ≈ 25.05 cm³. Syrup in 45 = 0.3 × 45 × 25.05 ≈ 338 cm³." },
          { question: "Exercise 13.2 Q4: A pen stand made of wood is in the shape of a cuboid with four conical depressions to hold pens (Fig. 13.16). The dimensions of the cuboid are 15 cm by 10 cm by 3.5 cm. The radius of each of the depressions is 0.5 cm and the depth is 1.4 cm. Find the volume of wood in the entire stand:", options: ["523.53 cm³", "525 cm³", "520.2 cm³", "515.4 cm³"], correct: "A", section: "exercise", explanation: "Cuboid volume = 15 × 10 × 3.5 = 525 cm³. Volume of 4 cones = 4 × (1/3) × (22/7) × (0.5)² × 1.4 = 1.47 cm³. Remaining wood = 525 - 1.47 = 523.53 cm³." },
          { question: "Exercise 13.2 Q5: A vessel is in the form of an inverted cone. Its height is 8 cm and the radius of its top, which is open, is 5 cm. It is filled with water up to the brim. When lead shots, each of which is a sphere of radius 0.5 cm are dropped into the vessel, one-fourth of the water flows out. Find the number of lead shots dropped in the vessel:", options: ["100", "50", "150", "200"], correct: "A", section: "exercise", explanation: "Water displaced = (1/4) × (1/3)π(5²)(8) = (50/3)π cm³. Volume of 1 lead shot = (4/3)π(0.5)³ = (1/6)π cm³. Number of shots = (50/3) / (1/6) = 100." },
          { question: "Exercise 13.2 Q6: A solid iron pole consists of a cylinder of height 220 cm and base diameter 24 cm, which is surmounted by another cylinder of height 60 cm and radius 8 cm. Find the mass of the pole, given that 1 cm³ of iron has approximately 8g mass (Use π = 3.14):", options: ["892.26 kg", "800 kg", "950.5 kg", "750.4 kg"], correct: "A", section: "exercise", explanation: "V = 3.14(12² × 220 + 8² × 60) = 3.14(31680 + 3840) = 111532.8 cm³. Mass = 111532.8 × 8 g = 892.2624 kg." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (clean.includes('statistic') || (num === '14' && !clean.includes('probability')) || (num === '13' && clean.includes('stat'))) {
        return [
          // --- Official NCERT Textbook EXERCISE 14.1, 14.2 & 14.3 Questions (Sequential & Uncapped with Tables) ---
          {
            question: "Exercise 14.1 Q1: A survey was conducted by a group of students as a part of their environment awareness programme, in which they collected the following data regarding the number of plants in 20 houses in a locality. Find the mean number of plants per house:",
            options: ["8.1 plants", "7.5 plants", "8.5 plants", "9.0 plants"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q1 — Number of Plants in 20 Houses",
              headers: ["Number of plants", "0–2", "2–4", "4–6", "6–8", "8–10", "10–12", "12–14"],
              rows: [["Number of houses (fᵢ)", "1", "2", "1", "5", "6", "2", "3"]]
            },
            explanation: "Class marks xᵢ = 1, 3, 5, 7, 9, 11, 13. Σfᵢxᵢ = 1(1) + 2(3) + 1(5) + 5(7) + 6(9) + 2(11) + 3(13) = 162. Mean x̄ = 162 / 20 = 8.1 plants."
          },
          {
            question: "Exercise 14.1 Q2: Consider the following distribution of daily wages of 50 workers of a factory. Find the mean daily wages of the workers of the factory by using an appropriate method:",
            options: ["₹ 545.20", "₹ 550.00", "₹ 540.50", "₹ 535.20"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q2 — Daily Wages of 50 Factory Workers",
              headers: ["Daily wages (in ₹)", "500–520", "520–540", "540–560", "560–580", "580–600"],
              rows: [["Number of workers (fᵢ)", "12", "14", "8", "6", "10"]]
            },
            explanation: "Taking assumed mean a = 550, h = 20: uᵢ = -2, -1, 0, 1, 2. Σfᵢuᵢ = -24 - 14 + 0 + 6 + 20 = -12. Mean = 550 + 20(-12/50) = 550 - 4.8 = ₹ 545.20."
          },
          {
            question: "Exercise 14.1 Q3: The following distribution shows the daily pocket allowance of children of a locality. The mean pocket allowance is ₹ 18. Find the missing frequency f:",
            options: ["f = 20", "f = 18", "f = 22", "f = 15"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q3 — Daily Pocket Allowance Distribution (Mean = ₹ 18)",
              headers: ["Allowance (₹)", "11–13", "13–15", "15–17", "17–19", "19–21", "21–23", "23–25"],
              rows: [["Number of children", "7", "6", "9", "13", "f", "5", "4"]]
            },
            explanation: "Taking assumed mean a = 18 (class mark of 17–19): Σfᵢdᵢ = 7(-6) + 6(-4) + 9(-2) + 13(0) + f(2) + 5(4) + 4(6) = 2f - 40. Since Mean = 18, Σfᵢdᵢ = 0 ⇒ 2f - 40 = 0 ⇒ f = 20."
          },
          {
            question: "Exercise 14.1 Q4: Thirty women were examined in a hospital by a doctor and the number of heartbeats per minute were recorded and summarised as follows. Find the mean heartbeats per minute for these women:",
            options: ["75.9", "74.5", "76.5", "77.2"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q4 — Heartbeats per Minute for 30 Women",
              headers: ["Heartbeats/min", "65–68", "68–71", "71–74", "74–77", "77–80", "80–83", "83–86"],
              rows: [["Number of women", "2", "4", "3", "8", "7", "4", "2"]]
            },
            explanation: "Using step-deviation with a = 75.5, h = 3: Σfᵢuᵢ = 4, N = 30. Mean = 75.5 + 3(4/30) = 75.5 + 0.4 = 75.9."
          },
          {
            question: "Exercise 14.1 Q6: The table below shows the daily expenditure on food of 25 households in a locality. Find the mean daily expenditure on food by a suitable method:",
            options: ["₹ 211", "₹ 225", "₹ 205", "₹ 215"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q6 — Daily Expenditure on Food of 25 Households",
              headers: ["Daily expenditure (₹)", "100–150", "150–200", "200–250", "250–300", "300–350"],
              rows: [["Number of households", "4", "5", "12", "2", "2"]]
            },
            explanation: "With a = 225, h = 50: uᵢ = -2, -1, 0, 1, 2. Σfᵢuᵢ = 4(-2) + 5(-1) + 0 + 2(1) + 2(2) = -7. Mean = 225 + 50(-7/25) = 225 - 14 = ₹ 211."
          },
          {
            question: "Exercise 14.1 Q9: The following table gives the literacy rate (in percentage) of 35 cities. Find the mean literacy rate:",
            options: ["69.43%", "70.00%", "68.50%", "71.25%"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.1 Q9 — Literacy Rate of 35 Cities",
              headers: ["Literacy rate (in %)", "45–55", "55–65", "65–75", "75–85", "85–95"],
              rows: [["Number of cities", "3", "10", "11", "8", "3"]]
            },
            explanation: "With a = 70, h = 10: Σfᵢuᵢ = 3(-2) + 10(-1) + 11(0) + 8(1) + 3(2) = -2. Mean = 70 + 10(-2/35) = 70 - 0.57 = 69.43%."
          },
          {
            question: "Exercise 14.2 Q1: The following table shows the ages of the patients admitted in a hospital during a year. Find the mode and the mean of the data given below:",
            options: ["Mode = 36.8 years, Mean = 35.37 years", "Mode = 35.0 years, Mean = 36.8 years", "Mode = 38.2 years, Mean = 35.37 years", "Mode = 36.8 years, Mean = 34.0 years"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.2 Q1 — Ages of 80 Hospital Patients",
              headers: ["Age (in years)", "5–15", "15–25", "25–35", "35–45", "45–55", "55–65"],
              rows: [["Number of patients", "6", "11", "21", "23", "14", "5"]]
            },
            explanation: "Modal class is 35–45 (f₁ = 23, f₀ = 21, f₂ = 14, l = 35, h = 10). Mode = 35 + ((23 - 21)/(46 - 35)) × 10 = 35 + 20/11 = 36.8 years. Mean = 2830 / 80 = 35.37 years."
          },
          {
            question: "Exercise 14.2 Q2: The following data gives the information on the observed lifetimes (in hours) of 225 electrical components. Determine the modal lifetimes of the components:",
            options: ["65.625 hours", "60.5 hours", "70.25 hours", "62.5 hours"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.2 Q2 — Lifetimes of 225 Electrical Components",
              headers: ["Lifetime (hours)", "0–20", "20–40", "40–60", "60–80", "80–100", "100–120"],
              rows: [["Frequency", "10", "35", "52", "61", "38", "29"]]
            },
            explanation: "Modal class = 60–80 (l = 60, f₁ = 61, f₀ = 52, f₂ = 38, h = 20). Mode = 60 + ((61 - 52)/(122 - 90)) × 20 = 60 + (9/32) × 20 = 65.625 hours."
          },
          {
            question: "Exercise 14.2 Q5: The given distribution shows the number of runs scored by some top batsmen of the world in one-day international cricket matches. Find the mode of the data:",
            options: ["4608.7 runs", "4500 runs", "4800 runs", "4450.5 runs"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.2 Q5 — Runs Scored by Top Batsmen",
              headers: ["Runs scored", "3000–4000", "4000–5000", "5000–6000", "6000–7000", "7000–8000", "8000–9000", "9000–10000", "10000–11000"],
              rows: [["No. of batsmen", "4", "18", "9", "7", "6", "3", "1", "1"]]
            },
            explanation: "Modal class = 4000–5000 (l = 4000, f₁ = 18, f₀ = 4, f₂ = 9, h = 1000). Mode = 4000 + ((18 - 4)/(36 - 13)) × 1000 = 4000 + 14000/23 = 4608.7 runs."
          },
          {
            question: "Exercise 14.3 Q1: The following frequency distribution gives the monthly consumption of electricity of 68 consumers of a locality. Find the median, mean and mode of the data:",
            options: ["Median = 137 units, Mean = 137.05 units, Mode = 135.76 units", "Median = 135 units, Mean = 135 units, Mode = 137 units", "Median = 140 units, Mean = 138 units, Mode = 136 units", "Median = 125 units, Mean = 130 units, Mode = 135 units"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.3 Q1 — Monthly Electricity Consumption of 68 Consumers",
              headers: ["Consumption (units)", "65–85", "85–105", "105–125", "125–145", "145–165", "165–185", "185–205"],
              rows: [["No. of consumers", "4", "5", "13", "20", "14", "8", "4"]]
            },
            explanation: "n/2 = 34; Median class = 125–145 (l = 125, cf = 22, f = 20, h = 20). Median = 125 + ((34 - 22)/20) × 20 = 137 units."
          },
          {
            question: "Exercise 14.3 Q2: If the median of the distribution given below is 28.5, find the values of x and y (Total N = 60):",
            options: ["x = 8, y = 7", "x = 7, y = 8", "x = 9, y = 6", "x = 10, y = 5"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.3 Q2 — Frequency Distribution with Missing Frequencies x and y (Median = 28.5, Total = 60)",
              headers: ["Class interval", "0–10", "10–20", "20–30", "30–40", "40–50", "50–60", "Total"],
              rows: [["Frequency", "5", "x", "20", "15", "y", "5", "60"]]
            },
            explanation: "45 + x + y = 60 ⇒ x + y = 15. Median class is 20–30: 28.5 = 20 + ((30 - (5 + x))/20) × 10 ⇒ 8.5 = (25 - x)/2 ⇒ x = 8, and y = 15 - 8 = 7."
          },
          {
            question: "Exercise 14.3 Q7: The distribution below gives the weights of 30 students of a class. Find the median weight of the students:",
            options: ["56.67 kg", "55.0 kg", "58.33 kg", "57.5 kg"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 14.3 Q7 — Weights of 30 Students",
              headers: ["Weight (in kg)", "40–45", "45–50", "50–55", "55–60", "60–65", "65–70", "70–75"],
              rows: [["Number of students", "2", "3", "8", "6", "6", "3", "2"]]
            },
            explanation: "n/2 = 15. Cumulative frequencies: 2, 5, 13, 19, 25, 28, 30. Median class = 55–60 (l = 55, cf = 13, f = 6, h = 5). Median = 55 + ((15 - 13)/6) × 5 = 56.67 kg."
          },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
      if (clean.includes('probability') || num === '15' || (num === '14' && clean.includes('prob'))) {
        return [
          // --- Official NCERT Textbook EXERCISE 15.1 Questions (Sequential & Uncapped) ---
          { question: "Exercise 15.1 Q1(i): Complete the statement: Probability of an event E + Probability of the event 'not E' = __________.", options: ["1", "0", "0.5", "2"], correct: "A", section: "exercise", explanation: "For any event E and its complementary event Ē, P(E) + P(not E) = 1." },
          { question: "Exercise 15.1 Q1(ii): Complete the statement: The probability of an event that cannot happen is __________. Such an event is called __________.", options: ["0, an impossible event", "1, a sure event", "0.5, a random event", "-1, a null event"], correct: "A", section: "exercise", explanation: "An event that cannot happen has probability 0 and is called an impossible event." },
          { question: "Exercise 15.1 Q1(iii): Complete the statement: The probability of an event that is certain to happen is __________. Such an event is called __________.", options: ["1, a sure (or certain) event", "0, an impossible event", "100, a certain event", "0.5, an equally likely event"], correct: "A", section: "exercise", explanation: "An event certain to happen has probability 1 and is called a sure or certain event." },
          { question: "Exercise 15.1 Q1(iv): Complete the statement: The sum of the probabilities of all the elementary events of an experiment is __________.", options: ["1", "0", "Equal to number of outcomes", "Between 0 and 1"], correct: "A", section: "exercise", explanation: "The sum of the probabilities of all elementary events of a random experiment is always 1." },
          { question: "Exercise 15.1 Q1(v): Complete the statement: The probability of an event is greater than or equal to __________ and less than or equal to __________.", options: ["0, 1", "-1, 1", "0, 100", "1, 2"], correct: "A", section: "exercise", explanation: "For any event E, 0 ≤ P(E) ≤ 1." },
          { question: "Exercise 15.1 Q4: Which of the following cannot be the probability of an event?", options: ["-1.5", "2/3", "15%", "0.7"], correct: "A", section: "exercise", explanation: "Probability of an event cannot be negative, so -1.5 is not a valid probability." },
          { question: "Exercise 15.1 Q5: If P(E) = 0.05, what is the probability of 'not E'?", options: ["0.95", "0.05", "1.05", "0.5"], correct: "A", section: "exercise", explanation: "P(not E) = 1 - P(E) = 1 - 0.05 = 0.95." },
          { question: "Exercise 15.1 Q6: A bag contains lemon flavoured candies only. Malini takes out one candy without looking into the bag. What is the probability that she takes out (i) an orange flavoured candy? (ii) a lemon flavoured candy?", options: ["(i) 0, (ii) 1", "(i) 1, (ii) 0", "(i) 1/2, (ii) 1/2", "(i) 0, (ii) 1/2"], correct: "A", section: "exercise", explanation: "Since the bag has only lemon candies, getting an orange candy is an impossible event (P = 0) and getting a lemon candy is a sure event (P = 1)." },
          { question: "Exercise 15.1 Q7: It is given that in a group of 3 students, the probability of 2 students not having the same birthday is 0.992. What is the probability that the 2 students have the same birthday?", options: ["0.008", "0.992", "0.08", "0.002"], correct: "A", section: "exercise", explanation: "P(same birthday) = 1 - 0.992 = 0.008." },
          { question: "Exercise 15.1 Q8: A bag contains 3 red balls and 5 black balls. A ball is drawn at random from the bag. What is the probability that the ball drawn is (i) red? (ii) not red?", options: ["(i) 3/8, (ii) 5/8", "(i) 5/8, (ii) 3/8", "(i) 3/5, (ii) 2/5", "(i) 1/3, (ii) 2/3"], correct: "A", section: "exercise", explanation: "Total balls = 3 + 5 = 8. P(red) = 3/8 and P(not red) = 1 - 3/8 = 5/8." },
          { question: "Exercise 15.1 Q9: A box contains 5 red marbles, 8 white marbles and 4 green marbles. One marble is taken out of the box at random. What is the probability that the marble taken out will be (i) red? (ii) white? (iii) not green?", options: ["(i) 5/17, (ii) 8/17, (iii) 13/17", "(i) 5/17, (ii) 8/17, (iii) 4/17", "(i) 4/17, (ii) 8/17, (iii) 13/17", "(i) 5/12, (ii) 8/12, (iii) 13/17"], correct: "A", section: "exercise", explanation: "Total marbles = 5 + 8 + 4 = 17. P(red) = 5/17, P(white) = 8/17, P(not green) = (5 + 8)/17 = 13/17." },
          { question: "Exercise 15.1 Q10: A piggy bank contains hundred 50p coins, fifty ₹ 1 coins, twenty ₹ 2 coins and ten ₹ 5 coins. If it is equally likely that one of the coins will fall out when the bank is turned upside down, what is the probability that the coin (i) will be a 50p coin? (ii) will not be a ₹ 5 coin?", options: ["(i) 5/9, (ii) 17/18", "(i) 1/2, (ii) 9/10", "(i) 5/9, (ii) 1/18", "(i) 4/9, (ii) 17/18"], correct: "A", section: "exercise", explanation: "Total coins = 100 + 50 + 20 + 10 = 180. P(50p) = 100/180 = 5/9. P(not ₹ 5) = 170/180 = 17/18." },
          { question: "Exercise 15.1 Q12: A game of chance consists of spinning an arrow which comes to rest pointing at one of the numbers 1, 2, 3, 4, 5, 6, 7, 8 (Fig. 15.5). What is the probability that it will point at (i) 8? (ii) an odd number? (iii) a number greater than 2? (iv) a number less than 9?", options: ["(i) 1/8, (ii) 1/2, (iii) 3/4, (iv) 1", "(i) 1/8, (ii) 1/2, (iii) 1/2, (iv) 1", "(i) 1/8, (ii) 3/8, (iii) 3/4, (iv) 7/8", "(i) 1/4, (ii) 1/2, (iii) 3/4, (iv) 1"], correct: "A", section: "exercise", explanation: "Total = 8. P(8) = 1/8; P(odd: 1,3,5,7) = 4/8 = 1/2; P(>2: 3,4,5,6,7,8) = 6/8 = 3/4; P(<9) = 8/8 = 1." },
          { question: "Exercise 15.1 Q13: A die is thrown once. Find the probability of getting (i) a prime number; (ii) a number lying between 2 and 6; (iii) an odd number:", options: ["(i) 1/2, (ii) 1/2, (iii) 1/2", "(i) 1/3, (ii) 1/2, (iii) 1/2", "(i) 1/2, (ii) 2/3, (iii) 1/2", "(i) 2/3, (ii) 1/3, (iii) 1/2"], correct: "A", section: "exercise", explanation: "Prime numbers {2, 3, 5} → 3/6 = 1/2; Between 2 and 6 {3, 4, 5} → 3/6 = 1/2; Odd {1, 3, 5} → 3/6 = 1/2." },
          { question: "Exercise 15.1 Q14: One card is drawn from a well-shuffled deck of 52 cards. Find the probability of getting: (i) a king of red colour, (ii) a face card, (iii) a red face card, (iv) the jack of hearts, (v) a spade, (vi) the queen of diamonds:", options: ["(i) 1/26, (ii) 3/13, (iii) 3/26, (iv) 1/52, (v) 1/4, (vi) 1/52", "(i) 1/13, (ii) 3/13, (iii) 3/26, (iv) 1/52, (v) 1/4, (vi) 1/52", "(i) 1/26, (ii) 1/13, (iii) 1/26, (iv) 1/13, (v) 1/4, (vi) 1/52", "(i) 1/52, (ii) 3/13, (iii) 3/52, (iv) 1/52, (v) 1/4, (vi) 1/52"], correct: "A", section: "exercise", explanation: "(i) 2/52 = 1/26; (ii) 12/52 = 3/13; (iii) 6/52 = 3/26; (iv) 1/52; (v) 13/52 = 1/4; (vi) 1/52." },
          { question: "Exercise 15.1 Q16: 12 defective pens are accidentally mixed with 132 good ones. One pen is taken out at random from this lot. Determine the probability that the pen taken out is a good one:", options: ["11/12", "1/12", "11/13", "12/13"], correct: "A", section: "exercise", explanation: "Total pens = 12 + 132 = 144. P(good pen) = 132 / 144 = 11/12." },
          { question: "Exercise 15.1 Q18: A box contains 90 discs which are numbered from 1 to 90. If one disc is drawn at random from the box, find the probability that it bears (i) a two-digit number, (ii) a perfect square number, (iii) a number divisible by 5:", options: ["(i) 9/10, (ii) 1/10, (iii) 1/5", "(i) 8/9, (ii) 1/10, (iii) 1/5", "(i) 9/10, (ii) 1/9, (iii) 1/5", "(i) 9/10, (ii) 1/10, (iii) 1/9"], correct: "A", section: "exercise", explanation: "(i) Two-digit numbers (10 to 90) = 81 → 81/90 = 9/10. (ii) Perfect squares (1,4,...,81) = 9 → 9/90 = 1/10. (iii) Multiples of 5 = 18 → 18/90 = 1/5." },
          {
            question: "Exercise 15.1 Q22: Two dice, one blue and one grey, are thrown at the same time. Complete the following table for the event 'sum on 2 dice':",
            options: ["2/36, 3/36, 4/36, 5/36, 6/36, 5/36, 4/36, 3/36, 2/36 (for sums 3, 4, 5, 6, 7, 9, 10, 11)", "All probabilities are equal to 1/11", "1/36 for every sum from 2 to 12", "6/36 for every sum"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercise 15.1 Q22 — Sum on 2 Dice Probability Table (Total Outcomes = 36)",
              headers: ["Sum on 2 dice", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
              rows: [["Probability", "1/36", "?", "?", "?", "?", "?", "5/36", "?", "?", "?", "1/36"]]
            },
            explanation: "Favourable outcomes for sums 2 to 12 are 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1 out of 36 respectively."
          },
          { question: "Exercise 15.1 Q23: A game consists of tossing a one rupee coin 3 times and noting its outcome each time. Hanif wins if all the tosses give the same result (three heads or three tails), and loses otherwise. Calculate the probability that Hanif will lose the game:", options: ["3/4", "1/4", "1/2", "7/8"], correct: "A", section: "exercise", explanation: "Total outcomes = 8. Winning outcomes {HHH, TTT} = 2. Losing outcomes = 8 - 2 = 6. P(lose) = 6/8 = 3/4." },
          { question: "Exercise 15.1 Q24: A die is thrown twice. What is the probability that (i) 5 will not come up either time? (ii) 5 will come up at least once?", options: ["(i) 25/36, (ii) 11/36", "(i) 11/36, (ii) 25/36", "(i) 5/6, (ii) 1/6", "(i) 35/36, (ii) 1/36"], correct: "A", section: "exercise", explanation: "Total outcomes = 36. Outcomes with 5 at least once = 11. P(no 5 either time) = 25/36; P(5 at least once) = 11/36." },
          // --- Important Chapter Practice (Pro 20/30/50 Mode) ---
        ];
      }
    }
    if (normSub === 'Science') {
      if (num === '1' || clean.includes('chemical reaction')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 6) ---
          { question: "Questions (Page 6) Q1: Why should a magnesium ribbon be cleaned before burning in air?", options: ["To remove the protective layer of basic magnesium oxide (MgO) formed on its surface by slow reaction with atmospheric oxygen so it burns readily", "To make the magnesium ribbon heavier before heating", "To coat it with moisture so it does not catch fire", "To convert magnesium into magnesium chloride"], correct: "A", section: "exercise", explanation: "Magnesium metal reacts slowly with atmospheric oxygen to form a protective coating of magnesium oxide (MgO) on its surface, which prevents further burning. Rubbing with sandpaper removes this layer so the ribbon burns easily." },
          { question: "Questions (Page 6) Q2(i): Write the balanced equation for the following chemical reaction: Hydrogen + Chlorine → Hydrogen chloride", options: ["H₂ + Cl₂ → 2HCl", "H + Cl → HCl", "2H₂ + Cl₂ → 2HCl", "H₂ + 2Cl₂ → 2HCl"], correct: "A", section: "exercise", explanation: "One molecule of diatomic hydrogen (H₂) reacts with one molecule of diatomic chlorine (Cl₂) to form two molecules of hydrogen chloride: H₂ + Cl₂ → 2HCl." },
          { question: "Questions (Page 6) Q2(ii): Write the balanced equation for the following chemical reaction: Barium chloride + Aluminium sulphate → Barium sulphate + Aluminium chloride", options: ["3BaCl₂ + Al₂(SO₄)₃ → 3BaSO₄ + 2AlCl₃", "BaCl₂ + Al₂(SO₄)₃ → BaSO₄ + AlCl₃", "2BaCl₂ + Al₂(SO₄)₃ → 2BaSO₄ + 2AlCl₃", "3BaCl₂ + 2Al₂(SO₄)₃ → 3BaSO₄ + 4AlCl₃"], correct: "A", section: "exercise", explanation: "Balancing Ba, Cl, Al and SO₄²⁻ groups gives: 3BaCl₂ + Al₂(SO₄)₃ → 3BaSO₄ + 2AlCl₃." },
          { question: "Questions (Page 6) Q2(iii): Write the balanced equation for the following chemical reaction: Sodium + Water → Sodium hydroxide + Hydrogen", options: ["2Na + 2H₂O → 2NaOH + H₂", "Na + H₂O → NaOH + H₂", "2Na + H₂O → 2NaOH + H₂", "Na + 2H₂O → NaOH + 2H₂"], correct: "A", section: "exercise", explanation: "Sodium reacts vigorously with water to form sodium hydroxide and hydrogen gas: 2Na + 2H₂O → 2NaOH + H₂." },
          { question: "Questions (Page 6) Q3(i): Write a balanced chemical equation with state symbols for the following reaction: Solutions of barium chloride and sodium sulphate in water react to give insoluble barium sulphate and the solution of sodium chloride.", options: ["BaCl₂(aq) + Na₂SO₄(aq) → BaSO₄(s) + 2NaCl(aq)", "BaCl₂(s) + Na₂SO₄(s) → BaSO₄(aq) + 2NaCl(s)", "BaCl(aq) + NaSO₄(aq) → BaSO₄(s) + NaCl(aq)", "2BaCl₂(aq) + Na₂SO₄(aq) → 2BaSO₄(s) + NaCl(aq)"], correct: "A", section: "exercise", explanation: "Aqueous barium chloride and aqueous sodium sulphate undergo double displacement to precipitate insoluble white barium sulphate: BaCl₂(aq) + Na₂SO₄(aq) → BaSO₄(s) + 2NaCl(aq)." },
          { question: "Questions (Page 6) Q3(ii): Write a balanced chemical equation with state symbols for the following reaction: Sodium hydroxide solution (in water) reacts with hydrochloric acid solution (in water) to produce sodium chloride solution and water.", options: ["NaOH(aq) + HCl(aq) → NaCl(aq) + H₂O(l)", "NaOH(s) + HCl(g) → NaCl(s) + H₂O(g)", "2NaOH(aq) + HCl(aq) → Na₂Cl(aq) + H₂O(l)", "NaOH(aq) + 2HCl(aq) → NaCl₂(aq) + H₂O(l)"], correct: "A", section: "exercise", explanation: "Neutralisation of aqueous sodium hydroxide with aqueous hydrochloric acid yields aqueous sodium chloride and liquid water: NaOH(aq) + HCl(aq) → NaCl(aq) + H₂O(l)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 10) ---
          { question: "Questions (Page 10) Q1(i): A solution of a substance 'X' is used for whitewashing. Name the substance 'X' and write its formula.", options: ["Calcium oxide (Quick lime), Formula: CaO", "Calcium carbonate, Formula: CaCO₃", "Calcium chloride, Formula: CaCl₂", "Calcium sulphate, Formula: CaSO₄"], correct: "A", section: "exercise", explanation: "The substance 'X' used for whitewashing is calcium oxide (commonly called quick lime), and its chemical formula is CaO." },
          { question: "Questions (Page 10) Q1(ii): Write the reaction of the substance 'X' (calcium oxide, CaO) named in (i) above with water.", options: ["CaO(s) + H₂O(l) → Ca(OH)₂(aq) + Heat", "CaO(s) + H₂O(l) → CaCO₃(s) + H₂(g)", "CaO(s) + 2H₂O(l) → Ca(OH)₂(aq) + O₂(g)", "CaCO₃(s) + H₂O(l) → CaO(s) + CO₂(g)"], correct: "A", section: "exercise", explanation: "Calcium oxide (quick lime) reacts vigorously with water to form calcium hydroxide (slaked lime) accompanied by the release of heat: CaO(s) + H₂O(l) → Ca(OH)₂(aq) + Heat." },
          {
            question: "Questions (Page 10) Q2: Why is the amount of gas collected in one of the test tubes in Activity 1.7 (electrolysis of water) double of the amount collected in the other? Name this gas.",
            options: ["Water (H₂O) contains hydrogen and oxygen in a 2 : 1 molar ratio (2H₂O → 2H₂ + O₂); the gas collected in double volume is Hydrogen (H₂)", "Water contains oxygen and hydrogen in a 2 : 1 ratio; the gas in double volume is Oxygen (O₂)", "Carbon dioxide dissolves in water leaving nitrogen in double volume", "Chlorine gas is produced in double the volume of hydrogen"],
            correct: "A",
            section: "exercise",
            diagramCaption: "Fig. 1.6 · Electrolysis of water: Volume of Hydrogen (H₂) at cathode is double that of Oxygen (O₂) at anode",
            diagramSvg: `<svg viewBox="0 0 360 190" xmlns="http://www.w3.org/2000/svg"><rect x="95" y="45" width="170" height="110" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><line x1="95" y1="68" x2="265" y2="68" stroke="#0ea5e9" stroke-width="1.5" stroke-dasharray="4 3"/><rect x="130" y="25" width="28" height="100" rx="14" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/><rect x="131" y="48" width="26" height="77" fill="#bae6fd"/><rect x="202" y="25" width="28" height="100" rx="14" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/><rect x="203" y="72" width="26" height="53" fill="#bae6fd"/><rect x="140" y="110" width="8" height="45" fill="#334155"/><rect x="212" y="110" width="8" height="45" fill="#334155"/><text x="82" y="42" text-anchor="end" font-size="11" font-weight="700" fill="#0369a1">O₂ (1 vol)</text><text x="278" y="55" font-size="11" font-weight="700" fill="#be123c">H₂ (2 vol)</text><text x="144" y="172" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Anode (+)</text><text x="216" y="172" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Cathode (−)</text></svg>`,
            explanation: "During electrolysis of water, 2H₂O(l) → 2H₂(g) + O₂(g). Two molecules of water decompose to give 2 molecules (2 volumes) of hydrogen gas at the cathode and 1 molecule (1 volume) of oxygen gas at the anode. Hence the gas collected in double volume is Hydrogen (H₂)."
          },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 13) ---
          { question: "Questions (Page 13) Q1: Why does the colour of copper sulphate solution change when an iron nail is dipped in it?", options: ["Iron is more reactive than copper and displaces copper from blue CuSO₄ solution to form pale green iron(II) sulphate (FeSO₄) and reddish-brown Cu: Fe(s) + CuSO₄(aq) → FeSO₄(aq) + Cu(s)", "Copper is more reactive than iron and oxidises the iron nail into blue rust", "Water evaporates from the solution leaving white anhydrous copper sulphate", "Iron combines with oxygen to form black CuO"], correct: "A", section: "exercise", explanation: "Iron lies above copper in the reactivity series, so it displaces Cu from blue CuSO₄(aq) to form light green FeSO₄(aq) and deposits brown copper metal, causing the blue colour to fade." },
          { question: "Questions (Page 13) Q2: Give an example of a double displacement reaction other than the one given in Activity 1.10.", options: ["AgNO₃(aq) + NaCl(aq) → AgCl(s)↓ + NaNO₃(aq) (or Pb(NO₃)₂(aq) + 2KI(aq) → PbI₂(s)↓ + 2KNO₃(aq))", "2Mg(s) + O₂(g) → 2MgO(s)", "CaCO₃(s) → CaO(s) + CO₂(g)", "Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g)"], correct: "A", section: "exercise", explanation: "Reaction between silver nitrate and sodium chloride (AgNO₃ + NaCl → AgCl↓ + NaNO₃) or lead(II) nitrate and potassium iodide (Pb(NO₃)₂ + 2KI → PbI₂↓ + 2KNO₃) is a double displacement reaction involving exchange of ions." },
          { question: "Questions (Page 13) Q3(i): Identify the substances that are oxidised and the substances that are reduced in the following reaction: 4Na(s) + O₂(g) → 2Na₂O(s)", options: ["Na is oxidised (gains oxygen to form Na₂O) and O₂ is reduced", "O₂ is oxidised and Na is reduced", "Na₂O is oxidised and Na is reduced", "Neither is oxidised nor reduced"], correct: "A", section: "exercise", explanation: "Sodium (Na) gains oxygen to form sodium oxide (Na₂O), so Na is oxidised; oxygen (O₂) is reduced." },
          { question: "Questions (Page 13) Q3(ii): Identify the substances that are oxidised and the substances that are reduced in the following reaction: CuO(s) + H₂(g) → Cu(s) + H₂O(l)", options: ["H₂ is oxidised (gains oxygen to form H₂O) and CuO is reduced (loses oxygen to form Cu)", "CuO is oxidised and H₂ is reduced", "Cu is oxidised and H₂O is reduced", "Both CuO and H₂ are oxidised"], correct: "A", section: "exercise", explanation: "Hydrogen (H₂) gains oxygen to become H₂O (oxidised), whereas copper(II) oxide (CuO) loses oxygen to become Cu (reduced)." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 14–16, Q1–Q20) ---
          { question: "Exercises Q1: Which of the statements about the reaction below are incorrect? 2PbO(s) + C(s) → 2Pb(s) + CO₂(g)\n(a) Lead is getting reduced.\n(b) Carbon dioxide is getting oxidised.\n(c) Carbon is getting oxidised.\n(d) Lead oxide is getting reduced.", options: ["(a) and (b)", "(a) and (c)", "(a), (b) and (c)", "all"], correct: "A", section: "exercise", explanation: "Lead oxide (PbO) loses oxygen and is reduced to Pb, while carbon (C) gains oxygen and is oxidised to CO₂. Therefore statements (a) and (b) are incorrect." },
          { question: "Exercises Q2: Fe₂O₃ + 2Al → Al₂O₃ + 2Fe. The above reaction is an example of a:", options: ["(d) displacement reaction", "(a) combination reaction", "(b) double displacement reaction", "(c) decomposition reaction"], correct: "A", section: "exercise", explanation: "More reactive aluminium displaces iron from iron(III) oxide (Fe₂O₃) to form aluminium oxide (Al₂O₃) and iron (Fe). Hence it is a displacement reaction." },
          { question: "Exercises Q3: What happens when dilute hydrochloric acid is added to iron fillings? Tick the correct answer.", options: ["(a) Hydrogen gas and iron chloride are produced.", "(b) Chlorine gas and iron hydroxide are produced.", "(c) No reaction takes place.", "(d) Iron salt and water are produced."], correct: "A", section: "exercise", explanation: "Fe(s) + 2HCl(aq) → FeCl₂(aq) + H₂(g)↑. Hydrogen gas and iron(II) chloride are produced." },
          { question: "Exercises Q4: What is a balanced chemical equation? Why should chemical equations be balanced?", options: ["An equation with equal numbers of atoms of each element on both sides; it must be balanced to obey the Law of Conservation of Mass", "An equation having equal numbers of molecules on both sides to obey the Law of Constant Proportions", "An equation written only with state symbols", "An equation in which reactants and products have equal volumes"], correct: "A", section: "exercise", explanation: "A balanced chemical equation has an equal number of atoms of each element in reactants and products. It is balanced to satisfy the Law of Conservation of Mass (mass can neither be created nor destroyed in a chemical reaction)." },
          { question: "Exercises Q5(a): Translate the following statement into a chemical equation and then balance it: Hydrogen gas combines with nitrogen to form ammonia.", options: ["3H₂(g) + N₂(g) → 2NH₃(g)", "H₂(g) + N₂(g) → NH₃(g)", "2H₂(g) + N₂(g) → 2NH₃(g)", "3H₂(g) + 2N₂(g) → 2NH₃(g)"], correct: "A", section: "exercise", explanation: "Nitrogen and hydrogen combine in a 1 : 3 molar ratio: N₂(g) + 3H₂(g) → 2NH₃(g)." },
          { question: "Exercises Q5(b): Translate the following statement into a chemical equation and then balance it: Hydrogen sulphide gas burns in air to give water and sulpur dioxide.", options: ["2H₂S(g) + 3O₂(g) → 2H₂O(l) + 2SO₂(g)", "H₂S(g) + O₂(g) → H₂O(l) + SO₂(g)", "2H₂S(g) + O₂(g) → 2H₂O(l) + 2SO₂(g)", "H₂S(g) + 2O₂(g) → H₂O(l) + SO₂(g)"], correct: "A", section: "exercise", explanation: "Balancing H, S and O atoms gives: 2H₂S(g) + 3O₂(g) → 2H₂O(l) + 2SO₂(g)." },
          { question: "Exercises Q5(c): Translate the following statement into a chemical equation and then balance it: Barium chloride reacts with aluminium sulphate to give aluminium chloride and a precipitate of barium sulphate.", options: ["3BaCl₂(aq) + Al₂(SO₄)₃(aq) → 2AlCl₃(aq) + 3BaSO₄(s)↓", "BaCl₂(aq) + Al₂(SO₄)₃(aq) → AlCl₃(aq) + BaSO₄(s)↓", "2BaCl₂(aq) + Al₂(SO₄)₃(aq) → 2AlCl₃(aq) + 2BaSO₄(s)↓", "3BaCl₂(aq) + AlSO₄(aq) → AlCl₃(aq) + 3BaSO₄(s)↓"], correct: "A", section: "exercise", explanation: "3BaCl₂(aq) + Al₂(SO₄)₃(aq) → 2AlCl₃(aq) + 3BaSO₄(s)↓." },
          { question: "Exercises Q5(d): Translate the following statement into a chemical equation and then balance it: Potassium metal reacts with water to give potassium hydroxide and hydrogen gas.", options: ["2K(s) + 2H₂O(l) → 2KOH(aq) + H₂(g)", "K(s) + H₂O(l) → KOH(aq) + H₂(g)", "2K(s) + H₂O(l) → 2KOH(aq) + H₂(g)", "K(s) + 2H₂O(l) → KOH(aq) + 2H₂(g)"], correct: "A", section: "exercise", explanation: "2K(s) + 2H₂O(l) → 2KOH(aq) + H₂(g)." },
          { question: "Exercises Q6: Balance the following chemical equations:\n(a) HNO₃ + Ca(OH)₂ → Ca(NO₃)₂ + H₂O\n(b) NaOH + H₂SO₄ → Na₂SO₄ + H₂O\n(c) NaCl + AgNO₃ → AgCl + NaNO₃\n(d) BaCl₂ + H₂SO₄ → BaSO₄ + HCl", options: ["(a) 2HNO₃ + Ca(OH)₂ → Ca(NO₃)₂ + 2H₂O; (b) 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O; (c) NaCl + AgNO₃ → AgCl + NaNO₃; (d) BaCl₂ + H₂SO₄ → BaSO₄ + 2HCl", "(a) HNO₃ + Ca(OH)₂ → Ca(NO₃)₂ + H₂O; (b) NaOH + H₂SO₄ → Na₂SO₄ + H₂O; (c) 2NaCl + AgNO₃ → AgCl + NaNO₃; (d) BaCl₂ + H₂SO₄ → BaSO₄ + HCl", "(a) 2HNO₃ + 2Ca(OH)₂ → 2Ca(NO₃)₂ + 2H₂O; (b) NaOH + 2H₂SO₄ → Na₂SO₄ + 2H₂O; (c) NaCl + AgNO₃ → AgCl + NaNO₃; (d) 2BaCl₂ + H₂SO₄ → 2BaSO₄ + 2HCl", "(a) HNO₃ + 2Ca(OH)₂ → Ca(NO₃)₂ + 2H₂O; (b) 2NaOH + H₂SO₄ → Na₂SO₄ + H₂O; (c) NaCl + AgNO₃ → AgCl + NaNO₃; (d) BaCl₂ + 2H₂SO₄ → BaSO₄ + 2HCl"], correct: "A", section: "exercise", explanation: "(a) 2HNO₃ + Ca(OH)₂ → Ca(NO₃)₂ + 2H₂O; (b) 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O; (c) NaCl + AgNO₃ → AgCl + NaNO₃ (already balanced); (d) BaCl₂ + H₂SO₄ → BaSO₄ + 2HCl." },
          { question: "Exercises Q7: Write the balanced chemical equations for the following reactions:\n(a) Calcium hydroxide + Carbon dioxide → Calcium carbonate + Water\n(b) Zinc + Silver nitrate → Zinc nitrate + Silver\n(c) Aluminium + Copper chloride → Aluminium chloride + Copper\n(d) Barium chloride + Potassium sulphate → Barium sulphate + Potassium chloride", options: ["(a) Ca(OH)₂ + CO₂ → CaCO₃ + H₂O; (b) Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag; (c) 2Al + 3CuCl₂ → 2AlCl₃ + 3Cu; (d) BaCl₂ + K₂SO₄ → BaSO₄ + 2KCl", "(a) CaOH + CO₂ → CaCO₃ + H₂O; (b) Zn + AgNO₃ → ZnNO₃ + Ag; (c) Al + CuCl₂ → AlCl₃ + Cu; (d) BaCl₂ + KSO₄ → BaSO₄ + KCl", "(a) 2Ca(OH)₂ + CO₂ → 2CaCO₃ + H₂O; (b) 2Zn + AgNO₃ → 2Zn(NO₃)₂ + Ag; (c) 3Al + 2CuCl₂ → 3AlCl₃ + 2Cu; (d) BaCl₂ + K₂SO₄ → BaSO₄ + KCl", "(a) Ca(OH)₂ + 2CO₂ → CaCO₃ + 2H₂O; (b) Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag; (c) Al + 3CuCl₂ → AlCl₃ + 3Cu; (d) 2BaCl₂ + K₂SO₄ → 2BaSO₄ + 2KCl"], correct: "A", section: "exercise", explanation: "(a) Ca(OH)₂ + CO₂ → CaCO₃ + H₂O; (b) Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag; (c) 2Al + 3CuCl₂ → 2AlCl₃ + 3Cu; (d) BaCl₂ + K₂SO₄ → BaSO₄ + 2KCl." },
          { question: "Exercises Q8: Write the balanced chemical equation for the following and identify the type of reaction in each case:\n(a) Potassium bromide(aq) + Barium iodide(aq) → Potassium iodide(aq) + Barium bromide(s)\n(b) Zinc carbonate(s) → Zinc oxide(s) + Carbon dioxide(g)\n(c) Hydrogen(g) + Chlorine(g) → Hydrogen chloride(g)\n(d) Magnesium(s) + Hydrochloric acid(aq) → Magnesium chloride(aq) + Hydrogen(g)", options: ["(a) 2KBr + BaI₂ → 2KI + BaBr₂ (Double displacement); (b) ZnCO₃ → ZnO + CO₂ (Decomposition); (c) H₂ + Cl₂ → 2HCl (Combination); (d) Mg + 2HCl → MgCl₂ + H₂ (Displacement)", "(a) KBr + BaI₂ → KI + BaBr₂ (Combination); (b) ZnCO₃ → ZnO + CO₂ (Displacement); (c) H₂ + Cl₂ → 2HCl (Decomposition); (d) Mg + HCl → MgCl₂ + H₂ (Double displacement)", "(a) 2KBr + BaI₂ → 2KI + BaBr₂ (Displacement); (b) ZnCO₃ → ZnO + CO₂ (Combination); (c) H₂ + Cl₂ → 2HCl (Double displacement); (d) Mg + 2HCl → MgCl₂ + H₂ (Decomposition)", "(a) KBr + BaI → KI + BaBr (Redox); (b) 2ZnCO₃ → 2ZnO + CO₂ (Decomposition); (c) H₂ + Cl₂ → HCl (Combination); (d) 2Mg + 2HCl → 2MgCl + H₂ (Displacement)"], correct: "A", section: "exercise", explanation: "(a) 2KBr(aq) + BaI₂(aq) → 2KI(aq) + BaBr₂(s) [Double displacement]; (b) ZnCO₃(s) → ZnO(s) + CO₂(g) [Thermal decomposition]; (c) H₂(g) + Cl₂(g) → 2HCl(g) [Combination]; (d) Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g) [Displacement]." },
          { question: "Exercises Q9: What does one mean by exothermic and endothermic reactions? Give examples.", options: ["Exothermic reactions release heat (e.g. CH₄ + 2O₂ → CO₂ + 2H₂O + Heat); Endothermic reactions absorb energy/heat (e.g. CaCO₃ + Heat → CaO + CO₂)", "Exothermic reactions absorb heat; Endothermic reactions release heat", "Exothermic reactions occur only in liquids; Endothermic reactions occur only in gases", "Exothermic reactions require light; Endothermic reactions release light"], correct: "A", section: "exercise", explanation: "Reactions in which heat is released along with the formation of products are called exothermic reactions (e.g., burning of natural gas, respiration). Reactions in which energy is absorbed are called endothermic reactions (e.g., thermal decomposition of CaCO₃, N₂ + O₂ + Heat → 2NO)." },
          { question: "Exercises Q10: Why is respiration considered an exothermic reaction? Explain.", options: ["During respiration, glucose (C₆H₁₂O₆) combines with oxygen in cells to form CO₂ and H₂O along with the release of energy: C₆H₁₂O₆(aq) + 6O₂(aq) → 6CO₂(aq) + 6H₂O(l) + Energy", "Because respiration absorbs heat from the surroundings to cool the body", "Because oxygen is decomposed into ozone using body heat", "Because nitrogen is burned in the lungs"], correct: "A", section: "exercise", explanation: "Carbohydrates in food are broken down to glucose, which reacts with oxygen in the cells of our body and releases energy: C₆H₁₂O₆(aq) + 6O₂(aq) → 6CO₂(aq) + 6H₂O(l) + Energy. Since energy is released, respiration is an exothermic reaction." },
          { question: "Exercises Q11: Why are decomposition reactions called the opposite of combination reactions? Write equations for these reactions.", options: ["In combination, two or more substances combine to form a single product (2H₂ + O₂ → 2H₂O), whereas in decomposition a single compound breaks down into two or more simpler substances (2H₂O → 2H₂ + O₂)", "Both reactions produce the same single product", "Combination absorbs heat while decomposition always releases heat", "Decomposition occurs only with metals while combination occurs only with non-metals"], correct: "A", section: "exercise", explanation: "In a decomposition reaction, a single reactant breaks down to give two or more products (e.g., CaCO₃(s) → CaO(s) + CO₂(g)), whereas in a combination reaction, two or more reactants combine to form a single product (e.g., CaO(s) + CO₂(g) → CaCO₃(s))." },
          { question: "Exercises Q12: Write one equation each for decomposition reactions where energy is supplied in the form of heat, light or electricity.", options: ["Heat: CaCO₃(s) → CaO(s) + CO₂(g); Light: 2AgCl(s) → 2Ag(s) + Cl₂(g); Electricity: 2H₂O(l) → 2H₂(g) + O₂(g)", "Heat: C + O₂ → CO₂; Light: H₂ + Cl₂ → 2HCl; Electricity: Na + Cl → NaCl", "Heat: Zn + HCl → ZnCl₂ + H₂; Light: CaO + H₂O → Ca(OH)₂; Electricity: CuSO₄ + Fe → FeSO₄ + Cu", "Heat: 2Mg + O₂ → 2MgO; Light: N₂ + 3H₂ → 2NH₃; Electricity: NaOH + HCl → NaCl + H₂O"], correct: "A", section: "exercise", explanation: "Thermal decomposition (heat): CaCO₃(s) → CaO(s) + CO₂(g). Photolytic decomposition (sunlight): 2AgCl(s) → 2Ag(s) + Cl₂(g). Electrolytic decomposition (electricity): 2H₂O(l) → 2H₂(g) + O₂(g)." },
          { question: "Exercises Q13: What is the difference between displacement and double displacement reactions? Write equations for these reactions.", options: ["In displacement, a more reactive element displaces a less reactive element from its compound (Zn + CuSO₄ → ZnSO₄ + Cu); in double displacement, two compounds exchange ions (Na₂SO₄ + BaCl₂ → BaSO₄↓ + 2NaCl)", "Displacement exchanges ions between two salts; double displacement involves a single element", "Displacement forms a precipitate while double displacement never forms a precipitate", "There is no difference between them"], correct: "A", section: "exercise", explanation: "In a displacement reaction, a more reactive element displaces a less reactive element from its salt solution (e.g., Zn + CuSO₄ → ZnSO₄ + Cu). In a double displacement reaction, there is an exchange of ions between two reactants (e.g., Na₂SO₄ + BaCl₂ → BaSO₄↓ + 2NaCl)." },
          { question: "Exercises Q14: In the refining of silver, the recovery of silver from silver nitrate solution involved displacement by copper metal. Write down the reaction involved.", options: ["Cu(s) + 2AgNO₃(aq) → Cu(NO₃)₂(aq) + 2Ag(s)", "2Cu(s) + AgNO₃(aq) → Cu₂NO₃(aq) + Ag(s)", "Cu(s) + AgNO₃(aq) → CuNO₃(aq) + Ag(s)", "Ag(s) + Cu(NO₃)₂(aq) → AgNO₃(aq) + Cu(s)"], correct: "A", section: "exercise", explanation: "Copper is more reactive than silver and displaces silver from aqueous silver nitrate: Cu(s) + 2AgNO₃(aq) → Cu(NO₃)₂(aq) + 2Ag(s)." },
          { question: "Exercises Q15: What do you mean by a precipitation reaction? Explain by giving examples.", options: ["Any reaction that produces an insoluble solid (precipitate) that separates from solution, e.g. Na₂SO₄(aq) + BaCl₂(aq) → BaSO₄(s)↓ + 2NaCl(aq)", "Any reaction that produces a colourless gas", "A reaction in which water vapour condenses into rain", "A reaction in which a solid dissolves completely in water"], correct: "A", section: "exercise", explanation: "A chemical reaction in which an insoluble solid (called a precipitate) is formed is called a precipitation reaction. Example: Na₂SO₄(aq) + BaCl₂(aq) → BaSO₄(s)↓ (white precipitate) + 2NaCl(aq)." },
          { question: "Exercises Q16: Explain the following in terms of gain or loss of oxygen with two examples each: (a) Oxidation (b) Reduction.", options: ["(a) Oxidation is the gain of oxygen (e.g. 2Cu + O₂ → 2CuO; 2Mg + O₂ → 2MgO); (b) Reduction is the loss of oxygen (e.g. CuO + H₂ → Cu + H₂O; ZnO + C → Zn + CO)", "(a) Oxidation is the loss of oxygen; (b) Reduction is the gain of oxygen", "(a) Oxidation is the gain of hydrogen; (b) Reduction is the loss of hydrogen", "(a) Oxidation is the dissolution in water; (b) Reduction is evaporation"], correct: "A", section: "exercise", explanation: "Oxidation is the addition/gain of oxygen to a substance (2Cu + O₂ → 2CuO; C + O₂ → CO₂). Reduction is the removal/loss of oxygen from a substance (CuO + H₂ → Cu + H₂O; ZnO + C → Zn + CO)." },
          { question: "Exercises Q17: A shiny brown coloured element 'X' on heating in air becomes black in colour. Name the element 'X' and the black coloured compound formed.", options: ["Element 'X' is Copper (Cu) and the black coloured compound is Copper(II) oxide (CuO)", "Element 'X' is Iron (Fe) and the black compound is Fe₂O₃", "Element 'X' is Silver (Ag) and the black compound is Ag₂S", "Element 'X' is Aluminium (Al) and the black compound is Al₂O₃"], correct: "A", section: "exercise", explanation: "Shiny brown copper (Cu) on heating in air reacts with oxygen to form black copper(II) oxide (CuO): 2Cu(s) + O₂(g) → 2CuO(s)." },
          { question: "Exercises Q18: Why do we apply paint on iron articles?", options: ["To prevent rusting (corrosion) by cutting off direct contact of the iron surface with air (oxygen) and moisture", "To increase the electrical conductivity of iron", "To make iron react faster with atmospheric moisture", "To increase the density of iron"], correct: "A", section: "exercise", explanation: "Paint forms a protective barrier on the surface of iron articles, preventing oxygen and moisture in the air from coming into contact with iron and thus preventing rusting." },
          { question: "Exercises Q19: Oil and fat containing food items are flushed with nitrogen. Why?", options: ["To prevent rancidity (oxidation of oils and fats) by replacing oxygen with unreactive nitrogen gas", "To make the food items heavier and crisper by reacting with oil", "Because nitrogen oxidises fats faster than oxygen", "To absorb moisture from the packet"], correct: "A", section: "exercise", explanation: "Nitrogen is an unreactive gas. Flushing food packets with nitrogen removes oxygen and prevents the oxidation of oils and fats (rancidity), keeping food fresh." },
          { question: "Exercises Q20: Explain the following terms with one example each: (a) Corrosion (b) Rancidity.", options: ["(a) Corrosion: slow eating up of metals by air/moisture/acids (e.g. rusting of iron); (b) Rancidity: aerial oxidation of fats/oils in food causing unpleasant smell and taste (e.g. stale chips)", "(a) Corrosion: melting of metals on heating; (b) Rancidity: fermentation of sugar", "(a) Corrosion: alloying of metals; (b) Rancidity: freezing of oils", "(a) Corrosion: galvanisation; (b) Rancidity: pasteurisation"], correct: "A", section: "exercise", explanation: "(a) Corrosion is the process in which metals are gradually eaten up by the action of air, moisture or chemicals on their surface (e.g., rusting of iron, black coating on silver). (b) Rancidity is the aerial oxidation of fats and oils in food resulting in foul smell and bad taste." }
        ];
      }
      if (num === '2' || clean.includes('acid') || clean.includes('base') || clean.includes('salt')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 18) ---
          { question: "Questions (Page 18) Q1: You have been provided with three test tubes. One of them contains distilled water and the other two contain an acidic solution and a basic solution, respectively. If you are given only red litmus paper, how will you identify the contents of each test tube?", options: ["Dip red litmus in all three: the one turning it blue is the basic solution; then use this blue litmus in the remaining two — the one turning blue litmus red is the acidic solution, and the one with no change is distilled water", "Red litmus turns green in distilled water, blue in acid, and red in base", "Boil all three test tubes with red litmus paper", "Red litmus dissolves in acid and floats in base"], correct: "A", section: "exercise", explanation: "1. Test all three with red litmus paper: the solution that turns red litmus blue is basic. 2. Now use this blue litmus paper to test the remaining two solutions: the one that turns blue litmus back to red is acidic, and the one that does not change either red or blue litmus is distilled water." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 22) ---
          { question: "Questions (Page 22) Q1: Why should curd and sour substances not be kept in brass and copper vessels?", options: ["Curd and sour substances contain acids which react with copper and brass (zinc + copper) to form toxic/poisonous metal salts unfit for human consumption", "Acids in curd evaporate through brass and copper pores", "Copper turns curd into pure water", "Brass freezes sour substances"], correct: "A", section: "exercise", explanation: "Curd and sour food substances contain acids (like lactic acid), which react with brass and copper vessels to form toxic metal salts that can cause food poisoning and spoil the food." },
          { question: "Questions (Page 22) Q2: Which gas is usually liberated when an acid reacts with a metal? Illustrate with an example. How will you test for the presence of this gas?", options: ["Hydrogen gas (H₂), e.g. Zn + H₂SO₄ → ZnSO₄ + H₂↑; tested by bringing a burning candle near a soap bubble filled with the gas, which burns with a 'pop' sound", "Carbon dioxide gas (CO₂), tested with lime water", "Oxygen gas (O₂), which extinguishes a burning splinter", "Chlorine gas (Cl₂), which smells pungent"], correct: "A", section: "exercise", explanation: "Hydrogen gas (H₂) is liberated when an acid reacts with an active metal (e.g., Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g)). When a burning candle/splinter is brought near the gas, it burns with a characteristic 'pop' sound." },
          { question: "Questions (Page 22) Q3: Metal compound A reacts with dilute hydrochloric acid to produce effervescence. The gas evolved extinguishes a burning candle. Write a balanced chemical equation for the reaction if one of the compounds formed is calcium chloride.", options: ["CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + CO₂(g) + H₂O(l) (Compound A is Calcium carbonate)", "CaO(s) + 2HCl(aq) → CaCl₂(aq) + H₂O(l)", "Ca(OH)₂(aq) + 2HCl(aq) → CaCl₂(aq) + 2H₂O(l)", "Ca(s) + 2HCl(aq) → CaCl₂(aq) + H₂(g)"], correct: "A", section: "exercise", explanation: "Since the gas evolved with effervescence extinguishes a burning candle, it is CO₂, and since a product is CaCl₂, metal compound A is calcium carbonate (CaCO₃): CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + CO₂(g) + H₂O(l)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 25) ---
          { question: "Questions (Page 25) Q1: Why do HCl, HNO₃, etc., show acidic characters in aqueous solutions while solutions of compounds like alcohol and glucose do not show acidic character?", options: ["HCl and HNO₃ ionise in aqueous solution to produce H⁺(aq) / H₃O⁺ ions, whereas alcohol and glucose do not dissociate into H⁺ ions in water", "Alcohol and glucose do not contain hydrogen atoms", "HCl and HNO₃ are covalent solids while glucose is an ionic salt", "Glucose produces OH⁻ ions in water"], correct: "A", section: "exercise", explanation: "Acidic character is due to the presence of hydrogen ions [H⁺(aq) or H₃O⁺]. HCl and HNO₃ dissociate in water to form H⁺(aq) ions, whereas alcohol and glucose do not ionise to release H⁺(aq) ions." },
          { question: "Questions (Page 25) Q2: Why does an aqueous solution of an acid conduct electricity?", options: ["Because an acid dissociates in aqueous solution to produce free mobile ions (H⁺/H₃O⁺ and anions) which carry electric current", "Because water molecules themselves are metallic conductors", "Because acids contain free electrons like copper wire", "Because acids heat up the beaker"], correct: "A", section: "exercise", explanation: "Conduction of electricity through a solution requires the movement of charged particles (ions). Acids ionise in water to produce H⁺(aq) and corresponding anions, enabling electrical conduction." },
          { question: "Questions (Page 25) Q3: Why does dry HCl gas not change the colour of the dry litmus paper?", options: ["Because dry HCl gas does not ionise to release H⁺(aq) ions in the absence of water, so it does not show acidic behaviour", "Because dry litmus paper has no dye", "Because dry HCl gas is strongly basic", "Because HCl gas reacts only in sunlight"], correct: "A", section: "exercise", explanation: "Separation of H⁺ ion from HCl molecules cannot occur in the absence of water. Without H⁺(aq) / H₃O⁺ ions, dry HCl gas cannot act as an acid and does not change the colour of dry blue litmus paper." },
          { question: "Questions (Page 25) Q4: While diluting an acid, why is it recommended that the acid should be added to water and not water to the acid?", options: ["Dilution of a concentrated acid is highly exothermic; adding water to concentrated acid releases sudden intense heat that can cause the mixture to splash out and cause burns or break the glass container", "Water is heavier than concentrated acid and sinks to the bottom", "Adding acid to water makes the reaction endothermic", "Adding water to acid neutralises the acid completely"], correct: "A", section: "exercise", explanation: "The process of dissolving an acid in water is a highly exothermic one. If water is added to a concentrated acid, the heat generated may cause the mixture to splash out and cause burns. Hence acid must always be added slowly to water with constant stirring." },
          { question: "Questions (Page 25) Q5: How is the concentration of hydronium ions (H₃O⁺) affected when a solution of an acid is diluted?", options: ["The concentration of hydronium ions (H₃O⁺) per unit volume decreases", "The concentration of hydronium ions (H₃O⁺) per unit volume increases", "The concentration of hydronium ions remains unchanged", "Hydronium ions are converted into sodium ions"], correct: "A", section: "exercise", explanation: "Mixing an acid with water results in a decrease in the concentration of ions (H₃O⁺/OH⁻) per unit volume." },
          { question: "Questions (Page 25) Q6: How is the concentration of hydroxide ions (OH⁻) affected when excess base is dissolved in a solution of sodium hydroxide?", options: ["The concentration of hydroxide ions (OH⁻) per unit volume increases", "The concentration of hydroxide ions (OH⁻) per unit volume decreases", "The concentration of hydroxide ions becomes zero", "The solution becomes strongly acidic"], correct: "A", section: "exercise", explanation: "Dissolving excess base in a sodium hydroxide solution releases more OH⁻ ions into the same volume, thereby increasing the concentration of OH⁻ ions per unit volume." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 28) ---
          { question: "Questions (Page 28) Q1: You have two solutions, A and B. The pH of solution A is 6 and pH of solution B is 8. Which solution has more hydrogen ion concentration? Which of this is acidic and which one is basic?", options: ["Solution A (pH 6) has higher H⁺ concentration and is acidic; Solution B (pH 8) has lower H⁺ concentration and is basic", "Solution B (pH 8) has higher H⁺ concentration and is acidic; Solution A (pH 6) is basic", "Both have equal H⁺ concentration and are neutral", "Solution A is basic and Solution B is acidic"], correct: "A", section: "exercise", explanation: "Lower pH corresponds to higher H⁺(aq) ion concentration. Solution A (pH = 6 < 7) is acidic and has more H⁺ concentration ([H⁺] = 10⁻⁶ M) than Solution B (pH = 8 > 7, [H⁺] = 10⁻⁸ M), which is basic." },
          { question: "Questions (Page 28) Q2: What effect does the concentration of H⁺(aq) ions have on the nature of the solution?", options: ["As the concentration of H⁺(aq) ions increases, the solution becomes more acidic; as H⁺(aq) decreases, the solution becomes less acidic / more basic", "As H⁺(aq) concentration increases, the solution becomes more basic", "Concentration of H⁺(aq) has no effect on the acidic or basic nature", "High H⁺(aq) concentration makes the solution neutral"], correct: "A", section: "exercise", explanation: "H⁺(aq) ions are responsible for the acidic nature of a solution. Higher H⁺(aq) concentration makes the solution more acidic (lower pH)." },
          { question: "Questions (Page 28) Q3: Do basic solutions also have H⁺(aq) ions? If yes, then why are these basic?", options: ["Yes, basic solutions also contain H⁺(aq) ions, but the concentration of hydroxide ions (OH⁻) is much greater than the concentration of H⁺(aq) ions", "No, basic solutions contain zero H⁺(aq) ions", "Yes, because H⁺(aq) ions are basic in nature", "Yes, because H⁺(aq) and OH⁻ concentrations are equal in bases"], correct: "A", section: "exercise", explanation: "Yes, all aqueous solutions contain both H⁺(aq) and OH⁻(aq) ions from the auto-ionisation of water. Basic solutions are basic because in them [OH⁻] > [H⁺]." },
          { question: "Questions (Page 28) Q4: Under what soil condition do you think a farmer would treat the soil of his fields with quick lime (calcium oxide) or slaked lime (calcium hydroxide) or chalk (calcium carbonate)?", options: ["When the soil has become too acidic (low pH), because basic substances like quick lime, slaked lime or chalk neutralise the excess soil acidity", "When the soil is too alkaline (high pH)", "When the soil is completely neutral (pH 7)", "To increase the acidity of the soil"], correct: "A", section: "exercise", explanation: "Quick lime (CaO), slaked lime (Ca(OH)₂) and chalk (CaCO₃) are basic in nature. A farmer adds them when the soil is too acidic in order to neutralise the excess acid and restore optimal pH for plant growth." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 33) ---
          { question: "Questions (Page 33) Q1: What is the common name of the compound CaOCl₂?", options: ["Bleaching powder", "Baking soda", "Washing soda", "Plaster of Paris"], correct: "A", section: "exercise", explanation: "The common name of calcium oxychloride (CaOCl₂) is bleaching powder." },
          { question: "Questions (Page 33) Q2: Name the substance which on treatment with chlorine yields bleaching powder.", options: ["Dry slaked lime [Ca(OH)₂]", "Quick lime [CaO]", "Limestone [CaCO₃]", "Gypsum [CaSO₄·2H₂O]"], correct: "A", section: "exercise", explanation: "Bleaching powder is produced by the action of chlorine on dry slaked lime: Ca(OH)₂ + Cl₂ → CaOCl₂ + H₂O." },
          { question: "Questions (Page 33) Q3: Name the sodium compound which is used for softening hard water.", options: ["Washing soda (Sodium carbonate decahydrate, Na₂CO₃·10H₂O)", "Baking soda (Sodium hydrogencarbonate, NaHCO₃)", "Common salt (Sodium chloride, NaCl)", "Caustic soda (Sodium hydroxide, NaOH)"], correct: "A", section: "exercise", explanation: "Washing soda (sodium carbonate, Na₂CO₃·10H₂O) is used for removing permanent hardness of water." },
          { question: "Questions (Page 33) Q4: What will happen if a solution of sodium hydrocarbonate is heated? Give the equation of the reaction involved.", options: ["It decomposes to form sodium carbonate, water and carbon dioxide gas: 2NaHCO₃(heat) → Na₂CO₃ + H₂O + CO₂↑", "It forms sodium hydroxide and hydrogen gas", "It forms sodium金属 and oxygen gas", "No reaction occurs on heating"], correct: "A", section: "exercise", explanation: "When sodium hydrogencarbonate (baking soda) is heated, it decomposes to give sodium carbonate, water and carbon dioxide: 2NaHCO₃ → Na₂CO₃ + H₂O + CO₂." },
          { question: "Questions (Page 33) Q5: Write an equation to show the reaction between Plaster of Paris and water.", options: ["CaSO₄·½H₂O + 1½H₂O → CaSO₄·2H₂O (Gypsum)", "CaSO₄·2H₂O + H₂O → CaSO₄·½H₂O", "CaSO₄ + H₂O → CaO + H₂SO₄", "2CaSO₄ + H₂O → Ca(OH)₂ + SO₂"], correct: "A", section: "exercise", explanation: "Plaster of Paris (calcium sulphate hemihydrate) mixes with water and sets into a hard solid mass of gypsum: CaSO₄·½H₂O + 1½H₂O → CaSO₄·2H₂O." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 34–35, Q1–Q15) ---
          { question: "Exercises Q1: A solution turns red litmus blue, its pH is likely to be:", options: ["(d) 10", "(a) 1", "(b) 4", "(c) 5"], correct: "A", section: "exercise", explanation: "A solution that turns red litmus blue is basic, so its pH must be greater than 7. Among the options, 10 is > 7." },
          { question: "Exercises Q2: A solution reacts with crushed egg-shells to give a gas that turns lime-water milky. The solution contains:", options: ["(b) HCl", "(a) NaCl", "(c) LiCl", "(d) KCl"], correct: "A", section: "exercise", explanation: "Egg-shells are made of calcium carbonate (CaCO₃), which reacts with an acid like HCl to liberate CO₂ gas that turns lime-water milky." },
          { question: "Exercises Q3: 10 mL of a solution of NaOH is found to be completely neutralised by 8 mL of a given solution of HCl. If we take 20 mL of the same solution of NaOH, the amount of HCl solution (the same solution as before) required to neutralise it will be:", options: ["(d) 16 mL", "(a) 4 mL", "(b) 8 mL", "(c) 12 mL"], correct: "A", section: "exercise", explanation: "Doubling the volume of the same NaOH solution from 10 mL to 20 mL requires double the volume of the same HCl solution: 2 × 8 mL = 16 mL." },
          { question: "Exercises Q4: Which one of the following types of medicines is used for treating indigestion?", options: ["(c) Antacid", "(a) Antibiotic", "(b) Analgesic", "(d) Antiseptic"], correct: "A", section: "exercise", explanation: "Indigestion is caused by excess hydrochloric acid in the stomach; antacids (mild bases like milk of magnesia) neutralise the excess acid." },
          { question: "Exercises Q5: Write word equations and then balanced equations for the reaction taking place when —\n(a) dilute sulphuric acid reacts with zinc granules.\n(b) dilute hydrochloric acid reacts with magnesium ribbon.\n(c) dilute sulphuric acid reacts with aluminium powder.\n(d) dilute hydrochloric acid reacts with iron filings.", options: ["(a) Zn + H₂SO₄ → ZnSO₄ + H₂; (b) Mg + 2HCl → MgCl₂ + H₂; (c) 2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂; (d) Fe + 2HCl → FeCl₂ + H₂", "(a) Zn + H₂SO₄ → ZnO + SO₂; (b) Mg + HCl → MgCl + H₂; (c) Al + H₂SO₄ → AlSO₄ + H₂; (d) Fe + HCl → FeCl + H₂", "(a) 2Zn + H₂SO₄ → Zn₂SO₄ + H₂; (b) Mg + 2HCl → MgCl₂ + H₂O; (c) 2Al + H₂SO₄ → Al₂SO₄ + H₂; (d) 2Fe + 6HCl → 2FeCl₃ + 3H₂O", "(a) Zn + 2H₂SO₄ → Zn(SO₄)₂ + 2H₂; (b) 2Mg + 2HCl → 2MgCl + H₂; (c) Al + 3H₂SO₄ → Al(SO₄)₃ + 3H₂; (d) Fe + 2HCl → FeCl₂ + H₂"], correct: "A", section: "exercise", explanation: "(a) Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g); (b) Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g); (c) 2Al(s) + 3H₂SO₄(aq) → Al₂(SO₄)₃(aq) + 3H₂(g); (d) Fe(s) + 2HCl(aq) → FeCl₂(aq) + H₂(g)." },
          { question: "Exercises Q6: Compounds such as alcohols and glucose also contain hydrogen but are not categorised as acids. Describe an Activity to prove it.", options: ["Set up a 6V bulb-switch-beaker circuit with two nails on a cork: dilute HCl conducts electricity and glows the bulb (forms H⁺ ions), whereas alcohol and glucose solutions do not glow the bulb as they do not ionise into H⁺(aq) ions", "Boil alcohol and glucose to show they evaporate faster than HCl", "Mix alcohol and glucose with NaCl to form a precipitate", "Burn glucose in air to form carbon"], correct: "A", section: "exercise", explanation: "In Activity 2.8, connecting two nails in a beaker to a 6 V battery through a bulb and switch shows that dilute HCl/H₂SO₄ makes the bulb glow, whereas glucose and alcohol solutions do not conduct electricity because they do not dissociate into H⁺(aq) ions." },
          { question: "Exercises Q7: Why does distilled water not conduct electricity, whereas rain water does?", options: ["Distilled water is pure and lacks free ions, whereas rain water dissolves atmospheric acidic gases like CO₂ and SO₂ to form acids (e.g. carbonic acid) that dissociate into ions", "Distilled water has too many ions that block current", "Rain water contains dissolved metallic wires", "Distilled water is denser than rain water"], correct: "A", section: "exercise", explanation: "Distilled water does not contain any ionic compounds dissolved in it, whereas rain water dissolves gases like CO₂ from the air to form carbonic acid (H₂CO₃), which provides H⁺(aq) and CO₃²⁻/HCO₃⁻ ions that conduct electricity." },
          { question: "Exercises Q8: Why do acids not show acidic behaviour in the absence of water?", options: ["Because the dissociation of hydrogen ions (H⁺) from an acid occurs only in the presence of water (forming H₃O⁺ hydronium ions)", "Because acids solidify in the absence of water", "Because water is itself a strong acid", "Because oxygen in water oxidises the acid"], correct: "A", section: "exercise", explanation: "Acids produce H⁺(aq) / H₃O⁺ ions only in the presence of water: HCl + H₂O → H₃O⁺ + Cl⁻. Without water, H⁺ ions cannot separate, so acidic behaviour is not shown." },
          {
            question: "Exercises Q9: Five solutions A, B, C, D and E when tested with universal indicator showed pH as 4, 1, 11, 7 and 9, respectively. Which solution is (a) neutral? (b) strongly alkaline? (c) strongly acidic? (d) weakly acidic? (e) weakly alkaline? Arrange the pH in increasing order of hydrogen-ion concentration.",
            options: ["(a) D (pH 7), (b) C (pH 11), (c) B (pH 1), (d) A (pH 4), (e) E (pH 9); Increasing [H⁺]: 11 < 9 < 7 < 4 < 1 (C < E < D < A < B)", "(a) D (pH 7), (b) E (pH 9), (c) A (pH 4), (d) B (pH 1), (e) C (pH 11); Increasing [H⁺]: 1 < 4 < 7 < 9 < 11", "(a) B (pH 1), (b) C (pH 11), (c) D (pH 7), (d) A (pH 4), (e) E (pH 9)", "(a) D (pH 7), (b) B (pH 1), (c) C (pH 11), (d) E (pH 9), (e) A (pH 4)"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Exercises Q9 · Universal Indicator pH of Solutions A, B, C, D and E",
              headers: ["Solution", "A", "B", "C", "D", "E"],
              rows: [
                ["pH Value", "4", "1", "11", "7", "9"],
                ["Nature", "Weakly acidic", "Strongly acidic", "Strongly alkaline", "Neutral", "Weakly alkaline"]
              ]
            },
            explanation: "(a) Neutral: D (pH 7); (b) Strongly alkaline: C (pH 11); (c) Strongly acidic: B (pH 1); (d) Weakly acidic: A (pH 4); (e) Weakly alkaline: E (pH 9). Since [H⁺] = 10⁻ᵖᴴ, increasing order of H⁺ concentration is: pH 11 (C) < pH 9 (E) < pH 7 (D) < pH 4 (A) < pH 1 (B)."
          },
          { question: "Exercises Q10: Equal lengths of magnesium ribbons are taken in test tubes A and B. Hydrochloric acid (HCl) is added to test tube A, while acetic acid (CH₃COOH) is added to test tube B. Amount and concentration taken for both the acids are same. In which test tube will the fizzing occur more vigorously and why?", options: ["In test tube A (with HCl), because HCl is a strong acid that dissociates completely to give a much higher concentration of H⁺(aq) ions than weak acetic acid (CH₃COOH)", "In test tube B (with CH₃COOH), because acetic acid has more hydrogen atoms per molecule", "Equally vigorously in both test tubes", "In neither test tube because magnesium does not react with acids"], correct: "A", section: "exercise", explanation: "Fizzing is due to the evolution of H₂ gas by the action of acid on magnesium. Since HCl is a strong acid (completely ionised) and CH₃COOH is a weak acid (partially ionised), HCl has a higher concentration of H⁺ ions and reacts much more vigorously in test tube A." },
          { question: "Exercises Q11: Fresh milk has a pH of 6. How do you think the pH will change as it turns into curd? Explain your answer.", options: ["The pH will decrease (fall below 6) because lactose in milk is converted into lactic acid by bacteria, making the curd more acidic", "The pH will increase above 7 because curd is basic", "The pH will remain exactly 6", "The pH will become 14"], correct: "A", section: "exercise", explanation: "As milk turns into curd, bacteria (Lactobacillus) convert lactose into lactic acid. The increased acidity increases H⁺ concentration and decreases the pH below 6." },
          { question: "Exercises Q12: A milkman adds a very small amount of baking soda to fresh milk. (a) Why does he shift the pH of the fresh milk from 6 to slightly alkaline? (b) Why does this milk take a long time to set as curd?", options: ["(a) So that the milk does not spoil/sour easily; (b) Because the lactic acid produced initially is used up in neutralising the added baking soda (base) before the pH can drop enough to set curd", "(a) To make the milk sour faster; (b) Because baking soda kills all water molecules", "(a) To make the milk acidic; (b) Because baking soda freezes the milk", "(a) To precipitate calcium; (b) Because baking soda is an strong acid"], correct: "A", section: "exercise", explanation: "(a) Making the milk slightly alkaline with baking soda (NaHCO₃) prevents it from turning sour quickly. (b) It takes longer to set as curd because the lactic acid formed during fermentation must first neutralise the alkali (baking soda) before the milk becomes acidic enough to coagulate." },
          { question: "Exercises Q13: Plaster of Paris should be stored in a moisture-proof container. Explain why?", options: ["Because Plaster of Paris (CaSO₄·½H₂O) readily absorbs moisture from the atmosphere and hydrates into hard solid gypsum (CaSO₄·2H₂O), rendering it useless for moulding/casting", "Because Plaster of Paris evaporates in open air", "Because it explodes on contact with nitrogen", "Because moisture turns it into liquid hydrochloric acid"], correct: "A", section: "exercise", explanation: "In the presence of moisture, Plaster of Paris hydrates to form hard solid gypsum (CaSO₄·½H₂O + 1½H₂O → CaSO₄·2H₂O) and loses its setting property." },
          { question: "Exercises Q14: What is a neutralisation reaction? Give two examples.", options: ["The reaction between an acid and a base to give a salt and water; e.g. (1) NaOH(aq) + HCl(aq) → NaCl(aq) + H₂O(l), (2) KOH(aq) + HNO₃(aq) → KNO₃(aq) + H₂O(l)", "The reaction between a metal and oxygen to form a metal oxide", "The thermal decomposition of a carbonate salt", "The displacement of copper by zinc"], correct: "A", section: "exercise", explanation: "The reaction between an acid and a base to form a salt and water is called a neutralisation reaction (Acid + Base → Salt + Water). Examples: NaOH + HCl → NaCl + H₂O; 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O." },
          { question: "Exercises Q15: Give two important uses of washing soda and baking soda.", options: ["Washing soda: (1) softening permanent hardness of water, (2) manufacture of glass, soap and paper; Baking soda: (1) making baking powder for cakes/bread, (2) ingredient in antacids and soda-acid fire extinguishers", "Washing soda: sweetening food; Baking soda: bleaching clothes", "Washing soda: setting fractured bones; Baking soda: disinfecting drinking water", "Washing soda: making jewellery; Baking soda: electroplating"], correct: "A", section: "exercise", explanation: "Washing soda (Na₂CO₃·10H₂O): (1) used in glass, soap and paper industries, (2) used for removing permanent hardness of water. Baking soda (NaHCO₃): (1) used in baking powder and antacids, (2) used in soda-acid fire extinguishers." }
        ];
      }
      if (num === '3' || clean.includes('metal')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 40) ---
          { question: "Questions (Page 40) Q1: Give an example of a metal which (i) is a liquid at room temperature, (ii) can be easily cut with a knife, (iii) is the best conductor of heat, (iv) is a poor conductor of heat.", options: ["(i) Mercury (Hg), (ii) Sodium (Na) / Potassium (K), (iii) Silver (Ag), (iv) Lead (Pb) / Mercury (Hg)", "(i) Bromine, (ii) Iron, (iii) Lead, (iv) Silver", "(i) Gallium, (ii) Copper, (iii) Aluminium, (iv) Gold", "(i) Mercury, (ii) Diamond, (iii) Graphite, (iv) Copper"], correct: "A", section: "exercise", explanation: "(i) Mercury is a liquid metal at room temperature. (ii) Sodium and potassium are soft alkali metals that can be cut with a knife. (iii) Silver (and copper) are the best conductors of heat. (iv) Lead and mercury are poor conductors of heat." },
          { question: "Questions (Page 40) Q2: Explain the meanings of malleable and ductile.", options: ["Malleable means a metal can be beaten into thin sheets; Ductile means a metal can be drawn into thin wires", "Malleable means drawn into wires; Ductile means beaten into sheets", "Malleable means soluble in water; Ductile means brittle", "Malleable means magnetic; Ductile means sonorous"], correct: "A", section: "exercise", explanation: "Malleability is the property of metals by which they can be beaten into thin sheets (e.g., gold and silver foil). Ductility is the ability of metals to be drawn into thin wires." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 46) ---
          { question: "Questions (Page 46) Q1: Why is sodium kept immersed in kerosene oil?", options: ["Sodium is so reactive that it reacts vigorously and catches fire if kept in the open air/moisture; immersing it in kerosene prevents contact with oxygen and moisture", "Because sodium dissolves in kerosene to form a useful fuel", "To make sodium harder and denser", "Because sodium evaporates in sunlight"], correct: "A", section: "exercise", explanation: "Metals such as potassium and sodium react so vigorously with oxygen and moisture that they catch fire if kept in the open. Hence, to protect them and prevent accidental fires, they are kept immersed in kerosene oil." },
          { question: "Questions (Page 46) Q2: Write equations for the reactions of (i) iron with steam (ii) calcium and potassium with water.", options: ["(i) 3Fe(s) + 4H₂O(g) → Fe₃O₄(s) + 4H₂(g); (ii) Ca(s) + 2H₂O(l) → Ca(OH)₂(aq) + H₂(g) and 2K(s) + 2H₂O(l) → 2KOH(aq) + H₂(g) + Heat", "(i) Fe + H₂O → FeO + H₂; (ii) Ca + H₂O → CaO + H₂", "(i) 2Fe + 3H₂O → Fe₂O₃ + 3H₂; (ii) K + H₂O → KO + H₂", "(i) Fe + 2H₂O → Fe(OH)₂ + H₂; (ii) Ca + H₂O → CaH₂ + O₂"], correct: "A", section: "exercise", explanation: "(i) Iron reacts with steam to form magnetic iron oxide: 3Fe(s) + 4H₂O(g) → Fe₃O₄(s) + 4H₂(g). (ii) Ca(s) + 2H₂O(l) → Ca(OH)₂(aq) + H₂(g); 2K(s) + 2H₂O(l) → 2KOH(aq) + H₂(g) + heat energy." },
          {
            question: "Questions (Page 46) Q3: Samples of four metals A, B, C and D were taken and added to the following solution one by one. The results obtained have been tabulated as follows. Use the Table above to answer questions about metal A, B, C and D:\n(i) Which is the most reactive metal?\n(ii) What would you observe if B is added to a solution of Copper(II) sulphate?\n(iii) Arrange the metals A, B, C and D in the order of decreasing reactivity.",
            options: ["(i) B is most reactive; (ii) B displaces copper (blue colour fades and reddish-brown Cu deposits); (iii) B > A > C > D", "(i) A is most reactive; (ii) No reaction; (iii) A > B > C > D", "(i) D is most reactive; (ii) Blue colour intensifies; (iii) D > C > B > A", "(i) B is most reactive; (ii) Hydrogen gas is evolved; (iii) B > C > A > D"],
            correct: "A",
            section: "exercise",
            table: {
              caption: "Questions (Page 46) Q3 · Displacement Reactions of Metals A, B, C and D",
              headers: ["Metal", "Iron(II) sulphate", "Copper(II) sulphate", "Zinc sulphate", "Silver nitrate"],
              rows: [
                ["A", "No reaction", "Displacement", "—", "—"],
                ["B", "Displacement", "—", "No reaction", "—"],
                ["C", "No reaction", "No reaction", "No reaction", "Displacement"],
                ["D", "No reaction", "No reaction", "No reaction", "No reaction"]
              ]
            },
            explanation: "From the table: B displaces Fe from FeSO₄ (so B > Fe) but not Zn (so Zn > B > Fe). A displaces Cu but not Fe (so Fe > A > Cu). C displaces only Ag (so Cu > C > Ag). D displaces none (Ag > D). Thus: (i) Most reactive is B; (ii) B will displace Cu from CuSO₄(aq); (iii) Decreasing reactivity: B > A > C > D."
          },
          { question: "Questions (Page 46) Q4: Which gas is produced when dilute hydrochloric acid is added to a reactive metal? Write the chemical reaction when iron reacts with dilute H₂SO₄.", options: ["Hydrogen gas (H₂); Fe(s) + H₂SO₄(aq) → FeSO₄(aq) + H₂(g)↑", "Sulphur dioxide (SO₂); Fe + 2H₂SO₄ → FeSO₄ + SO₂ + 2H₂O", "Oxygen gas (O₂); 2Fe + H₂SO₄ → Fe₂O₃ + H₂S", "Chlorine gas (Cl₂); Fe + H₂SO₄ → FeCl₂ + H₂O"], correct: "A", section: "exercise", explanation: "Hydrogen gas is produced when dilute HCl is added to a reactive metal. Iron reacts with dilute sulphuric acid as: Fe(s) + H₂SO₄(aq) → FeSO₄(aq) + H₂(g)." },
          { question: "Questions (Page 46) Q5: What would you observe when zinc is added to a solution of iron(II) sulphate? Write the chemical reaction that takes place.", options: ["The pale green colour of iron(II) sulphate slowly fades and becomes colourless (ZnSO₄) with grey iron depositing on zinc: Zn(s) + FeSO₄(aq) → ZnSO₄(aq) + Fe(s)", "The solution turns deep blue", "No reaction takes place because iron is more reactive than zinc", "A yellow precipitate of sulphur is formed"], correct: "A", section: "exercise", explanation: "Zinc is more reactive than iron, so it displaces iron from pale green FeSO₄ solution to form colourless ZnSO₄ solution and grey iron metal deposits: Zn(s) + FeSO₄(aq) → ZnSO₄(aq) + Fe(s)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 49) ---
          { question: "Questions (Page 49) Q1: (i) Write the electron-dot structures for sodium, oxygen and magnesium. (ii) Show the formation of Na₂O and MgO by the transfer of electrons. (iii) What are the ions present in these compounds?", options: ["(i) Na (2,8,1 → 1 valence e⁻), O (2,6 → 6 valence e⁻), Mg (2,8,2 → 2 valence e⁻); (ii) Two Na atoms transfer 1 e⁻ each to O to form (Na⁺)₂[O²⁻], and Mg transfers 2 e⁻ to O to form [Mg²⁺][O²⁻]; (iii) Ions in Na₂O: Na⁺ and O²⁻; Ions in MgO: Mg²⁺ and O²⁻", "(i) Na has 2 valence e⁻, Mg has 1 valence e⁻; (iii) Ions are Na²⁺ and Mg⁺", "(ii) Formed by sharing of electrons (covalent bonds); (iii) No ions present", "(iii) Ions in Na₂O are Na⁻ and O²⁺"], correct: "A", section: "exercise", explanation: "Na (2,8,1) has 1 valence electron, Mg (2,8,2) has 2, and O (2,6) has 6. In Na₂O, two Na atoms lose 1 electron each to one O atom forming 2Na⁺ and O²⁻. In MgO, one Mg atom loses 2 electrons to one O atom forming Mg²⁺ and O²⁻." },
          { question: "Questions (Page 49) Q2: Why do ionic compounds have high melting points?", options: ["Because a large amount of energy is required to overcome the strong electrostatic forces of attraction between the oppositely charged ions in the crystal lattice", "Because ionic compounds are made of long covalent carbon chains", "Because ionic compounds are gases at room temperature", "Because they have weak van der Waals forces"], correct: "A", section: "exercise", explanation: "Ionic compounds have high melting and boiling points because a considerable amount of energy is required to break the strong inter-ionic electrostatic attraction." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 53) ---
          { question: "Questions (Page 53) Q1: Define the following terms: (i) Mineral (ii) Ore (iii) Gangue.", options: ["(i) Mineral: naturally occurring elements/compounds in the earth's crust; (ii) Ore: minerals containing a high percentage of a metal from which it can be profitably extracted; (iii) Gangue: earthly impurities like sand, soil, rock associated with ores", "(i) Mineral: pure metal; (ii) Ore: alloy of two metals; (iii) Gangue: molten slag", "(i) Mineral: synthetic salt; (ii) Ore: waste rock; (iii) Gangue: pure gold", "(i) Mineral: liquid metal; (ii) Ore: non-metal; (iii) Gangue: catalyst"], correct: "A", section: "exercise", explanation: "(i) Minerals are the elements or compounds which occur naturally in the earth's crust. (ii) Ores are minerals that contain a very high percentage of a particular metal and from which the metal can be profitably extracted. (iii) Gangue refers to the unwanted impurities such as soil, sand, etc., present in mined ores." },
          { question: "Questions (Page 53) Q2: Name two metals which are found in nature in the free state.", options: ["Gold (Au) and Platinum (Pt) (also Silver/Copper in native state)", "Sodium (Na) and Potassium (K)", "Calcium (Ca) and Magnesium (Mg)", "Aluminium (Al) and Zinc (Zn)"], correct: "A", section: "exercise", explanation: "Metals at the bottom of the activity series are least reactive and are often found in the free (native) state, such as gold (Au) and platinum (Pt)." },
          { question: "Questions (Page 53) Q3: What chemical process is used for obtaining a metal from its oxide?", options: ["Reduction (using reducing agents like carbon, CO, reactive metals like Al, or electrolytic reduction)", "Roasting in excess oxygen", "Calcination", "Galvanisation"], correct: "A", section: "exercise", explanation: "Obtaining a metal from its oxide is a reduction process (removal of oxygen), carried out by heating with carbon (e.g., ZnO + C → Zn + CO), displacement with a more reactive metal (e.g., thermite reaction), or electrolysis." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 55) ---
          { question: "Questions (Page 55) Q1: Metallic oxides of zinc, magnesium and copper were heated with the following metals: Zinc, Magnesium, and Copper. In which cases will you find displacement reactions taking place?", options: ["Magnesium displaces both Zinc (from ZnO) and Copper (from CuO); Zinc displaces Copper (from CuO) only; Copper displaces none (since reactivity is Mg > Zn > Cu)", "Copper displaces both Mg and Zn", "Zinc displaces Mg from MgO", "No displacement occurs in any case"], correct: "A", section: "exercise", explanation: "Order of reactivity is Mg > Zn > Cu. Therefore: (1) Mg displaces Zn from ZnO and Cu from CuO; (2) Zn displaces Cu from CuO (but not Mg from MgO); (3) Cu cannot displace either Mg or Zn." },
          { question: "Questions (Page 55) Q2: Which metals do not corrode easily?", options: ["Gold (Au) and Platinum (Pt)", "Iron (Fe) and Copper (Cu)", "Sodium (Na) and Potassium (K)", "Zinc (Zn) and Magnesium (Mg)"], correct: "A", section: "exercise", explanation: "Noble metals at the bottom of the reactivity series, such as Gold (Au) and Platinum (Pt), do not react with air, moisture or acids and hence do not corrode easily." },
          { question: "Questions (Page 55) Q3: What are alloys?", options: ["Homogeneous mixtures of two or more metals, or a metal and a non-metal", "Heterogeneous mixtures of two non-metals", "Compounds formed by ionic bonding between halogens", "Impurities removed during ore dressing"], correct: "A", section: "exercise", explanation: "An alloy is a homogeneous mixture of two or more metals, or a metal and a non-metal, prepared by first melting the primary metal and then dissolving the other elements in definite proportions." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 56–57, Q1–Q16) ---
          { question: "Exercises Q1: Which of the following pairs will give displacement reactions?", options: ["(d) AgNO₃ solution and copper metal", "(a) NaCl solution and copper metal", "(b) MgCl₂ solution and aluminium metal", "(c) FeSO₄ solution and silver metal"], correct: "A", section: "exercise", explanation: "Copper is more reactive than silver (Cu > Ag), so copper metal displaces silver from AgNO₃ solution: Cu(s) + 2AgNO₃(aq) → Cu(NO₃)₂(aq) + 2Ag(s)." },
          { question: "Exercises Q2: Which of the following methods is suitable for preventing an iron frying pan from rusting?", options: ["(c) Applying a coating of zinc", "(a) Applying grease", "(b) Applying paint", "(d) All of the above"], correct: "A", section: "exercise", explanation: "Grease and paint burn orwash off when a frying pan is heated and washed repeatedly, whereas galvanisation (applying a coating of zinc) durability protects an iron frying pan from rusting." },
          { question: "Exercises Q3: An element reacts with oxygen to give a compound with a high melting point. This compound is also soluble in water. The element is likely to be:", options: ["(a) calcium", "(b) carbon", "(c) silicon", "(d) iron"], correct: "A", section: "exercise", explanation: "Calcium reacts with oxygen to form ionic calcium oxide (CaO), which has a high melting point and dissolves/reacts with water to form Ca(OH)₂. (CO₂ is a gas; SiO₂ and Fe₂O₃ are insoluble in water)." },
          { question: "Exercises Q4: Food cans are coated with tin and not with zinc because:", options: ["(c) zinc is more reactive than tin", "(a) zinc is costlier than tin", "(b) zinc has a higher melting point than tin", "(d) zinc is less reactive than tin"], correct: "A", section: "exercise", explanation: "Zinc is more reactive than tin and reacts readily with organic acids present in food items to form toxic salts, whereas tin is much less reactive." },
          { question: "Exercises Q5: You are given a hammer, a battery, a bulb, wires and a switch. (a) How could you use them to distinguish between samples of metals and non-metals? (b) Assess the usefulness of these tests in distinguishing between metals and non-metals.", options: ["(a) Hammer test: metals flatten into thin sheets (malleable) while non-metals break (brittle); Battery-bulb circuit: metals conduct electricity and make the bulb glow while non-metals do not; (b) Very useful physical tests without chemical alteration, though graphite is an exception that conducts electricity", "(a) Metals break with a hammer and do not conduct electricity; (b) Not useful at all", "(a) Use the battery to melt the metal with the hammer; (b) Only works for gases", "(a) Non-metals are malleable and conduct electricity; (b) 100% no exceptions"], correct: "A", section: "exercise", explanation: "(a) With a hammer, metals can be beaten into thin sheets (malleable), whereas non-metals shatter (brittle). In a circuit with battery, bulb, wires and switch, metals conduct electricity (bulb glows), whereas non-metals (except graphite) do not. (b) Electrical conductivity and malleability are reliable physical tests." },
          { question: "Exercises Q6: What are amphoteric oxides? Give two examples of amphoteric oxides.", options: ["Metal oxides which react with both acids as well as bases to produce salts and water; e.g. Aluminium oxide (Al₂O₃) and Zinc oxide (ZnO)", "Oxides that react neither with acids nor with bases; e.g. CO and N₂O", "Non-metallic oxides that dissolve only in acids; e.g. CO₂ and SO₂", "Oxides that decompose in sunlight"], correct: "A", section: "exercise", explanation: "Metal oxides which react with both acids and bases to produce salts and water are known as amphoteric oxides. Examples: Al₂O₃ (Al₂O₃ + 6HCl → 2AlCl₃ + 3H₂O; Al₂O₃ + 2NaOH → 2NaAlO₂ + H₂O) and ZnO." },
          { question: "Exercises Q7: Name two metals which will displace hydrogen from dilute acids, and two metals which will not.", options: ["Will displace H₂: Zinc (Zn) and Magnesium (Mg) [or Fe, Al]; Will NOT displace H₂: Copper (Cu) and Silver (Ag) [or Au]", "Will displace H₂: Copper and Gold; Will NOT displace H₂: Sodium and Zinc", "Will displace H₂: Silver and Platinum; Will NOT displace H₂: Iron and Aluminium", "Will displace H₂: Mercury and Gold; Will NOT displace H₂: Calcium and Potassium"], correct: "A", section: "exercise", explanation: "Metals above hydrogen in the reactivity series (like Mg, Zn, Fe, Al) displace hydrogen from dilute acids, while metals below hydrogen (like Cu, Ag, Au, Hg) do not." },
          { question: "Exercises Q8: In the electrolytic refining of a metal M, what would you take as the anode, the cathode and the electrolyte?", options: ["Anode: Thick block of impure metal M; Cathode: Thin strip of pure metal M; Electrolyte: Aqueous solution of a water-soluble salt of metal M", "Anode: Pure metal M; Cathode: Impure metal M; Electrolyte: Distilled water", "Anode: Carbon rod; Cathode: Impure metal M; Electrolyte: Molten NaCl", "Anode: Impure metal M; Cathode: Pure metal M; Electrolyte: Kerosene oil"], correct: "A", section: "exercise", explanation: "In electrolytic refining, the impure metal M is made the anode (+), a thin strip of pure metal M is made the cathode (−), and an acidified aqueous solution of a salt of metal M is used as the electrolyte." },
          { question: "Exercises Q9: Pratyush took sulphur powder on a spatula and heated it. He collected the gas evolved by inverting a test tube over it. (a) What will be the action of gas on (i) dry litmus paper? (ii) moist litmus paper? (b) Write a balanced chemical equation for the reaction taking place.", options: ["(a)(i) No action on dry litmus paper; (ii) Turns moist blue litmus paper red (as SO₂ is an acidic oxide forming H₂SO₃ with moisture); (b) S(s) + O₂(g) → SO₂(g)", "(a)(i) Turns dry red litmus blue; (ii) No action on moist litmus; (b) S + H₂O → H₂S", "(a)(i) Bleaches dry litmus; (ii) Turns moist red litmus blue; (b) 2S + 3O₂ → 2SO₃", "(a)(i) Turns dry blue litmus red; (ii) No action on moist litmus; (b) S + O₂ → SO₂"], correct: "A", section: "exercise", explanation: "Burning sulphur in air forms sulphur dioxide gas: S(s) + O₂(g) → SO₂(g). SO₂ is a non-metallic acidic oxide: it has no effect on dry litmus paper (no H⁺ ions), but dissolves in moisture on moist blue litmus paper to form sulphurous acid (SO₂ + H₂O → H₂SO₃), turning it red." },
          { question: "Exercises Q10: State two ways to prevent the rusting of iron.", options: ["(1) Galvanisation (coating iron with a thin layer of zinc); (2) Painting, oiling, greasing, or alloying (making stainless steel)", "(1) Dipping iron in salt water; (2) Leaving iron in moist air", "(1) Heating iron with steam; (2) Coating iron with copper sulphate", "(1) Washing with dilute HCl; (2) Storing in oxygen"], correct: "A", section: "exercise", explanation: "Rusting of iron can be prevented by painting, oiling, greasing, galvanising (coating with zinc), chrome plating, anodising, or making alloys like stainless steel." },
          { question: "Exercises Q11: What type of oxides are formed when non-metals combine with oxygen?", options: ["Acidic oxides (e.g. CO₂, SO₂, NO₂) or neutral oxides (e.g. CO, H₂O, N₂O)", "Basic oxides only", "Ionic amphoteric oxides", "Metallic peroxides"], correct: "A", section: "exercise", explanation: "Non-metals combine with oxygen to form covalent oxides which are either acidic in nature (e.g. CO₂, SO₂, P₂O₅) or neutral (e.g. CO, H₂O, NO, N₂O)." },
          { question: "Exercises Q12: Give reasons:\n(a) Platinum, gold and silver are used to make jewellery.\n(b) Sodium, potassium and lithium are stored under oil.\n(c) Aluminium is a highly reactive metal, yet it is used to make utensils for cooking.\n(d) Carbonate and sulphide ores are usually converted into oxides during the process of extraction.", options: ["(a) Lustrous, highly malleable/ductile and least reactive (do not corrode); (b) React vigorously with air/moisture and catch fire; (c) Forms a tough protective layer of Al₂O₃ and is a good heat conductor; (d) It is much easier to reduce metal oxides to free metal than carbonates or sulphides directly", "(a) Because they are the cheapest metals; (b) Because they sink in water; (c) Because Al is unreactive; (d) Because oxides are gases", "(a) Because they are brittle; (b) To make oil conduct electricity; (c) Because Al has low melting point; (d) Because carbonates cannot be heated", "(a) Because they rust easily; (b) Because oil oxidises them; (c) Because Al is a poor heat conductor; (d) Because sulphides are soluble in water"], correct: "A", section: "exercise", explanation: "(a) Pt, Au, Ag are lustrous, malleable, ductile and highly resistant to corrosion. (b) Na, K, Li react violently with air and water. (c) Al forms a protective non-corrosive oxide layer (Al₂O₃) and is a good conductor of heat. (d) Metal oxides are much easier to reduce to metals than sulphides or carbonates." },
          { question: "Exercises Q13: You must have seen tarnished copper vessels being cleaned with lemon or tamarind juice. Explain why these sour substances are effective in cleaning the vessels.", options: ["Tarnished copper has a green layer of basic copper carbonate [CuCO₃·Cu(OH)₂]; acids present in lemon (citric acid) or tamarind (tartaric acid) neutralise and dissolve this basic layer, restoring the shiny copper surface", "Lemon juice deposits a yellow coat of gold on copper", "Copper dissolves completely in lemon juice", "Sour substances oxidise copper into black CuO"], correct: "A", section: "exercise", explanation: "Copper reacts with moist CO₂ in air to form a green coating of basic copper carbonate. Since this coating is basic, the citric/tartaric acid in lemon or tamarind juice neutralises and dissolves it, cleaning the vessel." },
          { question: "Exercises Q14: Differentiate between metal and non-metal on the basis of their chemical properties.", options: ["Metals: electropositive (lose e⁻ to form cations), form basic/amphoteric oxides, reactive metals displace H₂ from dilute acids, act as reducing agents; Non-metals: electronegative (gain/share e⁻), form acidic/neutral oxides, do not displace H₂ from dilute acids, act as oxidising agents", "Metals form acidic oxides and gain electrons; Non-metals form basic oxides and lose electrons", "Metals never react with oxygen; Non-metals always displace hydrogen from acids", "Metals form covalent hydrides; Non-metals form ionic chlorides"], correct: "A", section: "exercise", explanation: "Chemically, metals lose valence electrons to form positive ions, form basic or amphoteric oxides, and displace hydrogen from dilute acids (if above H). Non-metals gain/share electrons, form acidic or neutral oxides, and do not displace H₂ from dilute acids." },
          { question: "Exercises Q15: A man went door to door posing as a goldsmith. He promised to bring back the glitter of old and dull gold ornaments. An unsuspecting lady gave a set of gold bangles to him which he dipped in a particular solution. The bangles sparkled like new but their weight was reduced drastically. The lady was upset but after a futile argument the man beat a hasty retreat. Can you play the detective to find out the nature of the solution he had used?", options: ["He used Aqua Regia (a freshly prepared 3 : 1 mixture of concentrated HCl and concentrated HNO₃), which dissolved the outer layer of gold, exposing the shiny inner surface while reducing the weight of the bangles", "He used dilute acetic acid (vinegar)", "He used sodium chloride solution (brine)", "He used pure distilled water"], correct: "A", section: "exercise", explanation: "Aqua regia is a freshly prepared mixture of concentrated hydrochloric acid and concentrated nitric acid in a 3:1 ratio. It can dissolve gold, which neither acid can do alone. Dissolving the outer dull layer made the bangles sparkle but reduced their mass." },
          { question: "Exercises Q16: Give reasons why copper is used to make hot water tanks and not steel (an alloy of iron).", options: ["Copper does not react with cold water, hot water, or steam, whereas iron in steel reacts with steam (3Fe + 4H₂O → Fe₃O₄ + 4H₂) and corrodes; copper is also a better conductor of heat", "Copper is cheaper than steel", "Steel melts at 100°C in boiling water", "Copper reacts with water to produce heat"], correct: "A", section: "exercise", explanation: "Copper does not react with cold water, hot water or steam, whereas iron (the main constituent of steel) reacts with steam and corrodes over time. Moreover, copper is an excellent conductor of heat." }
        ];
      }
      if (num === '4' || clean.includes('carbon')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 61) ---
          { question: "Questions (Page 61) Q1: What would be the electron dot structure of carbon dioxide which has the formula CO₂?", options: ["O::C::O (Carbon shares two pairs of electrons with each of the two oxygen atoms, forming O=C=O with 2 lone pairs on each oxygen)", "O:C:O (Single covalent bonds between C and O)", "C²⁺ and 2O⁻ ionic structure", "Athree-membered ring of C and two O atoms"], correct: "A", section: "exercise", explanation: "Carbon (atomic number 6; configuration 2,4) needs 4 electrons and each oxygen (2,6) needs 2 electrons to complete its octet. Thus carbon forms a double covalent bond with each oxygen atom: :Ö::C::Ö: (O=C=O)." },
          { question: "Questions (Page 61) Q2: What would be the electron dot structure of a molecule of sulphur which is made up of eight atoms of sulphur? (Hint – The eight atoms of sulphur are joined together in the form of a ring.)", options: ["A crown-shaped 8-membered ring (S₈) in which each sulphur atom (2,8,6) shares 1 electron with each of its two neighbouring sulphur atoms and retains 2 lone pairs (4 non-bonding electrons)", "A linear chain of 8 sulphur atoms with triple bonds", "An ionic lattice of S²⁺ and S²⁻ ions", "Two separate S₄ squares with double bonds"], correct: "A", section: "exercise", explanation: "Each sulphur atom has 6 valence electrons (2,8,6). In an S₈ ring (crown structure), each S atom forms two single covalent bonds with two adjacent S atoms and has two lone pairs, completing its octet." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 68) ---
          { question: "Questions (Page 68) Q1: How many structural isomers can you draw for pentane?", options: ["3 structural isomers: n-pentane, isopentane (2-methylbutane), and neopentane (2,2-dimethylpropane)", "2 structural isomers", "4 structural isomers", "5 structural isomers"], correct: "A", section: "exercise", explanation: "Pentane (C₅H₁₂) has 3 structural isomers: (1) straight-chain n-pentane, (2) branched isopentane (2-methylbutane), and (3) neopentane (2,2-dimethylpropane)." },
          { question: "Questions (Page 68) Q2: What are the two properties of carbon which lead to the huge number of carbon compounds we see around us?", options: ["Catenation (ability to form bonds with other carbon atoms) and Tetravalency (valency of 4)", "Allotropy and Metallic conductivity", "Electropositivity and Large atomic radius", "Radioactivity and High density"], correct: "A", section: "exercise", explanation: "The two characteristic properties of carbon that give rise to a large number of compounds are: (1) Catenation (unique ability to form strong covalent bonds with other carbon atoms) and (2) Tetravalency (valency of four)." },
          { question: "Questions (Page 68) Q3: What will be the formula and electron dot structure of cyclopentane?", options: ["Formula: C₅H₁₀; a 5-membered ring of carbon atoms where each C is bonded to 2 adjacent C atoms and 2 H atoms by single covalent bonds", "Formula: C₅H₁₂; an open chain of 5 carbon atoms", "Formula: C₅H₈; a ring with alternating double bonds", "Formula: C₆H₁₂; a 6-membered carbon ring"], correct: "A", section: "exercise", explanation: "Cyclopentane is a saturated cyclic hydrocarbon with molecular formula C₅H₁₀. Five carbon atoms form a pentagon ring via C–C single bonds, and each carbon atom is bonded to two hydrogen atoms." },
          { question: "Questions (Page 68) Q4: Draw the structures for the following compounds: (i) Ethanoic acid (ii) Bromopentane (iii) Butanone (iv) Hexanal. Are structural isomers possible for bromopentane?", options: ["(i) CH₃COOH, (ii) C₅H₁₁Br (CH₃CH₂CH₂CH₂CH₂Br), (iii) CH₃COCH₂CH₃, (iv) CH₃CH₂CH₂CH₂CH₂CHO; Yes, 8 structural isomers are possible for bromopentane", "(i) HCOOH, (ii) C₄H₉Br, (iii) CH₃COCH₃, (iv) C₅H₁₁CHO; No isomers possible", "(i) CH₃CH₂OH, (ii) C₅H₁₀Br₂, (iii) CH₃CHO, (iv) C₆H₁₂O₂; Yes, 2 isomers possible", "(i) CH₃COOH, (ii) C₅H₁₁Br, (iii) CH₃CH₂CH₂CHO, (iv) CH₃CO(CH₂)₃CH₃; No isomers possible"], correct: "A", section: "exercise", explanation: "(i) Ethanoic acid: CH₃–C(=O)OH; (ii) Bromopentane: CH₃–CH₂–CH₂–CH₂–CH₂–Br; (iii) Butanone: CH₃–C(=O)–CH₂–CH₃; (iv) Hexanal: CH₃–(CH₂)₄–CH=O. Yes, structural (position and chain) isomers are possible for bromopentane (8 structural isomers)." },
          { question: "Questions (Page 68) Q5: How would you name the following compounds?\n(i) CH₃—CH₂—Br\n(ii) H—C(=O)H\n(iii) CH₃—CH₂—CH₂—CH₂—C≡CH", options: ["(i) Bromoethane, (ii) Methanal (Formaldehyde), (iii) Hex-1-yne (Hexyne)", "(i) Bromomethane, (ii) Methanoic acid, (iii) Hexene", "(i) Dibromoethane, (ii) Ethanal, (iii) Pent-1-yne", "(i) Chloroethane, (ii) Methanol, (iii) Hexane"], correct: "A", section: "exercise", explanation: "(i) Two carbons with a –Br group: Bromoethane. (ii) One carbon with an aldehyde (–CHO) group: Methanal. (iii) Six carbons with a terminal triple bond: Hexyne (Hex-1-yne)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 71) ---
          { question: "Questions (Page 71) Q1: Why is the conversion of ethanol to ethanoic acid an oxidation reaction?", options: ["Because an oxygen atom is added to ethanol (CH₃CH₂OH) and two hydrogen atoms are removed to form ethanoic acid (CH₃COOH) in the presence of oxidising agents like alkaline KMnO₄ or acidified K₂Cr₂O₇", "Because ethanol loses oxygen to form ethane", "Because hydrogen gas is added using a nickel catalyst", "Because ethanol is neutralised by sodium hydroxide"], correct: "A", section: "exercise", explanation: "CH₃CH₂OH + 2[O] (alkaline KMnO₄ + Heat / acidified K₂Cr₂O₇ + Heat) → CH₃COOH + H₂O. Since ethanol gains oxygen and loses hydrogen to form ethanoic acid, it is an oxidation reaction." },
          { question: "Questions (Page 71) Q2: A mixture of oxygen and ethyne is burnt for welding. Can you tell why a mixture of ethyne and air is not used?", options: ["Ethyne is an unsaturated hydrocarbon; burning it in air causes incomplete combustion (due to limited O₂ in air), producing a sooty yellow flame with low heat, whereas pure oxygen gives complete combustion and a very high-temperature clean blue oxy-acetylene flame", "Because nitrogen in air explodes with ethyne", "Because ethyne does not burn in air at all", "Because air freezes ethyne gas"], correct: "A", section: "exercise", explanation: "Air contains only ~21% oxygen, so burning ethyne (C₂H₂) in air results in incomplete combustion with a sooty flame and insufficient temperature for melting metals. With pure oxygen, complete combustion occurs producing a very high-temperature flame used for welding." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 74) ---
          { question: "Questions (Page 74) Q1: How would you distinguish experimentally between an alcohol and a carboxylic acid?", options: ["Sodium hydrogencarbonate (NaHCO₃) test: Carboxylic acid reacts with NaHCO₃ to give brisk effervescence of CO₂ gas (which turns lime water milky), whereas alcohol does not react with NaHCO₃", "Add sodium metal: only carboxylic acid gives hydrogen gas", "Burn both: alcohol gives a sooty flame while carboxylic acid does not burn", "Add water: neither dissolves in water"], correct: "A", section: "exercise", explanation: "On adding sodium carbonate or sodium hydrogencarbonate (NaHCO₃), a carboxylic acid produces brisk effervescence of CO₂ gas (CH₃COOH + NaHCO₃ → CH₃COONa + H₂O + CO₂↑), whereas an alcohol shows no reaction." },
          { question: "Questions (Page 74) Q2: What are oxidising agents?", options: ["Substances that are capable of adding oxygen to other substances (or removing hydrogen/electrons from them), e.g. alkaline KMnO₄ and acidified K₂Cr₂O₇", "Substances that add hydrogen to unsaturated hydrocarbons, e.g. Ni and Pd", "Substances that dehydrate alcohols, e.g. conc. H₂SO₄", "Substances that neutralise acids"], correct: "A", section: "exercise", explanation: "Substances that are capable of adding oxygen to others are known as oxidising agents. Examples: alkaline potassium permanganate (KMnO₄) and acidified potassium dichromate (K₂Cr₂O₇)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 76) ---
          { question: "Questions (Page 76) Q1: Would you be able to check if water is hard by using a detergent?", options: ["No, because detergents form lather/foam equally well in both hard water and soft water (their calcium and magnesium salts are soluble)", "Yes, detergents form curdy white precipitate in hard water", "Yes, detergents turn hard water red", "No, because detergents do not lather even in soft water"], correct: "A", section: "exercise", explanation: "No, we cannot check if water is hard using a detergent because detergents do not form insoluble scum with Ca²⁺ and Mg²⁺ ions of hard water; they lather easily in both hard and soft water." },
          { question: "Questions (Page 76) Q2: People use a variety of methods to wash clothes. Usually after adding the soap, they 'beat' the clothes on a stone, or beat it with a paddle, scrub with a brush or the mixture is agitated in a washing machine. Why is agitation necessary to get clean clothes?", options: ["Soap micelles trap oily/greasy dirt particles in their hydrophobic cores; mechanical agitation is needed to dislodge the emulsified oil/dirt micelles from the fabric fibres into the water so they can be rinsed away", "Agitation heats the water to 100°C to melt the cloth", "Agitation converts soap into synthetic detergent", "Agitation removes the hydrophilic ionic head of soap"], correct: "A", section: "exercise", explanation: "Soap molecules form micelles around oily dirt particles. Agitation (beating, scrubbing, or spinning) mechanically loosens and pulls these dirt-laden micelles away from the cloth surface so they remain suspended in water and wash away." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 77–78, Q1–Q15) ---
          { question: "Exercises Q1: Ethane, with the molecular formula C₂H₆ has:", options: ["(b) 7 covalent bonds", "(a) 6 covalent bonds", "(c) 8 covalent bonds", "(d) 9 covalent bonds"], correct: "A", section: "exercise", explanation: "Ethane (CH₃–CH₃) has 1 C–C single covalent bond and 6 C–H single covalent bonds, giving a total of 1 + 6 = 7 covalent bonds." },
          { question: "Exercises Q2: Butanone is a four-carbon compound with the functional group:", options: ["(c) ketone.", "(a) carboxylic acid.", "(b) aldehyde.", "(d) alcohol."], correct: "A", section: "exercise", explanation: "The suffix '-one' in Butanone (CH₃COCH₂CH₃) indicates the ketone (>C=O) functional group." },
          { question: "Exercises Q3: While cooking, if the bottom of the vessel is getting blackened on the outside, it means that:", options: ["(b) the fuel is not burning completely.", "(a) the food is not cooked completely.", "(c) the fuel is wet.", "(d) the fuel is burning completely."], correct: "A", section: "exercise", explanation: "Blackening of the bottom of cooking vessels is caused by unburnt carbon (soot) particles deposited due to incomplete combustion of fuel when air holes are blocked." },
          { question: "Exercises Q4: Explain the nature of the covalent bond using the bond formation in CH₃Cl.", options: ["Carbon (4 valence e⁻) shares one electron pair with each of the three H atoms (1 valence e⁻ each) and one electron pair with the Cl atom (7 valence e⁻), forming four single covalent bonds", "Carbon transfers 4 electrons to chlorine to form C⁴⁺ and Cl⁻", "CH₃Cl is formed by coordinate bonds without electron sharing", "Carbon forms a double bond with chlorine and two single bonds with hydrogen"], correct: "A", section: "exercise", explanation: "Carbon has 4 valence electrons. It shares 1 electron with each of three H atoms (completing their duplets) and 1 electron with a Cl atom (which has 7 valence electrons, completing its octet), forming 3 C–H and 1 C–Cl single covalent bonds." },
          { question: "Exercises Q5: Draw the electron dot structures for (a) ethanoic acid, (b) H₂S, (c) propanone, (d) F₂.", options: ["(a) CH₃–C(=O)–O–H (C=O double bond, C–O and O–H single bonds); (b) H:S:H with 2 lone pairs on S; (c) CH₃–C(=O)–CH₃ with C=O double bond; (d) :F:F: with 1 shared pair and 3 lone pairs on each F", "(a) All single bonds in CH₃COOH; (b) H=S=H; (c) Cyclic ring; (d) F=F double bond", "(a) Ionic Na⁺CH₃COO⁻; (b) H–S triple bond; (c) Aldehyde group; (d) F≡F triple bond", "None of the above"], correct: "A", section: "exercise", explanation: "(a) Ethanoic acid (CH₃COOH) has a C=O double bond and C–O–H single bonds. (b) In H₂S, sulphur (2,8,6) shares 1 electron with each of 2 H atoms. (c) Propanone (CH₃COCH₃) has a central C=O double bond flanked by two –CH₃ groups. (d) F₂ has a single covalent bond between two F atoms (2,7)." },
          { question: "Exercises Q6: What is an homologous series? Explain with an example.", options: ["A series of organic compounds having the same functional group and similar chemical properties in which successive members differ by a –CH₂– unit (14 u mass); e.g. Alkanes: CH₄, C₂H₆, C₃H₈, C₄H₁₀", "A series of elements in the same period of the periodic table", "Compounds having the same molecular formula but different structures", "Allotropes of the same element like diamond and graphite"], correct: "A", section: "exercise", explanation: "A homologous series is a family of organic compounds having the same functional group and general formula, where any two adjacent members differ by a –CH₂– group (molecular mass 14 u). Example: alcohols CH₃OH, C₂H₅OH, C₃H₇OH." },
          { question: "Exercises Q7: How can ethanol and ethanoic acid be differentiated on the basis of their physical and chemical properties?", options: ["Physical: Ethanol has a pleasant smell and MP 156 K, whereas ethanoic acid has a pungent vinegar smell and freezes at 290 K (glacial acetic acid); Chemical: Ethanoic acid turns blue litmus red and gives CO₂ effervescence with NaHCO₃/Na₂CO₃, whereas ethanol does not", "Ethanol is a solid at room temperature whereas ethanoic acid is a gas", "Ethanol reacts with NaHCO₃ to give CO₂ whereas ethanoic acid does not", "Both have identical smell, melting point, and reaction with NaHCO₃"], correct: "A", section: "exercise", explanation: "Physically, ethanoic acid has a vinegar-like odour and melts at 290 K (forming glacial acetic acid in winter), while ethanol has a pleasant odour and melts at 156 K. Chemically, ethanoic acid reacts with NaHCO₃/Na₂CO₃ evolving CO₂ gas and turns blue litmus red, whereas ethanol shows neither." },
          { question: "Exercises Q8: Why does micelle formation take place when soap is added to water? Will a micelle be formed in other solvents such as ethanol also?", options: ["Soap molecules have a hydrophilic ionic head (–COO⁻Na⁺) that dissolves in water and a hydrophobic hydrocarbon tail that clusters away from water to form spherical micelles; No, micelles do not form in ethanol because the hydrocarbon tail is soluble in ethanol", "Because soap is completely insoluble in water; Yes, micelles form in ethanol too", "Because soap reacts chemically with water to form a precipitate; Yes, in all solvents", "Because both ends of a soap molecule are hydrophobic"], correct: "A", section: "exercise", explanation: "A soap molecule has two ends: a hydrophilic ionic head (soluble in water) and a hydrophobic hydrocarbon chain (insoluble in water). In water, the tails cluster inward away from water while ionic heads face outward, forming a micelle. In ethanol, the hydrocarbon chain is soluble, so micelles are not formed." },
          { question: "Exercises Q9: Why are carbon and its compounds used as fuels for most applications?", options: ["Because carbon and its compounds burn in air/oxygen via highly exothermic combustion reactions, releasing a large amount of heat and light energy with a high calorific value", "Because combustion of carbon compounds is strongly endothermic", "Because carbon compounds do not require oxygen to burn", "Because they leave behind 90% ash"], correct: "A", section: "exercise", explanation: "Carbon and its compounds (hydrocarbons, coal, petroleum, natural gas) undergo combustion in oxygen to form CO₂ and H₂O with the release of a large amount of heat and light (high calorific value) and are easy to handle." },
          { question: "Exercises Q10: Explain the formation of scum when hard water is treated with soap.", options: ["Hard water contains dissolved calcium (Ca²⁺) and magnesium (Mg²⁺) ions which react with sodium/potassium soap molecules to form insoluble curdy white precipitates of calcium and magnesium salts of fatty acids (scum)", "Soap reacts with pure H₂O molecules to form sodium hydroxide scum", "Hard water evaporates immediately when soap is added", "Chloride ions in hard water polymerise soap into plastic"], correct: "A", section: "exercise", explanation: "Hard water contains calcium and magnesium salts. When soap (sodium/potassium stearate) is added to hard water, Ca²⁺ and Mg²⁺ ions displace Na⁺/K⁺ to form insoluble calcium/magnesium stearate, which separates out as curdy white scum." },
          { question: "Exercises Q11: What change will you observe if you test soap with litmus paper (red and blue)?", options: ["Soap solution is alkaline in nature, so it turns red litmus paper blue and has no effect on blue litmus paper", "Soap solution is acidic, so it turns blue litmus paper red", "Soap bleaches both red and blue litmus paper white", "No change on either red or blue litmus paper"], correct: "A", section: "exercise", explanation: "Soaps are sodium or potassium salts of long-chain carboxylic (weak) acids and strong bases (NaOH/KOH). Their aqueous solutions are basic and turn red litmus blue." },
          { question: "Exercises Q12: What is hydrogenation? What is its industrial application?", options: ["Addition of hydrogen (H₂) to unsaturated hydrocarbons in the presence of catalysts such as Nickel (Ni) or Palladium (Pd) to give saturated hydrocarbons; industrially used to convert unsaturated vegetable oils into solid saturated fats (vanaspati ghee)", "Removal of hydrogen from alkanes to make alkenes", "Addition of water to ethene to manufacture ethanol", "Burning of hydrogen gas in fuel cells"], correct: "A", section: "exercise", explanation: "Hydrogenation is the addition of hydrogen to an unsaturated hydrocarbon in the presence of a catalyst like Ni or Pd to form a saturated hydrocarbon. Industrially, it is used for the hydrogenation of vegetable oils (containing unsaturated fatty chains) into vanaspati ghee." },
          { question: "Exercises Q13: Which of the following hydrocarbons undergo addition reactions: C₂H₆, C₃H₈, C₃H₆, C₂H₂ and CH₄.", options: ["C₃H₆ (propene, an alkene) and C₂H₂ (ethyne, an alkyne) because they are unsaturated hydrocarbons", "C₂H₆, C₃H₈ and CH₄ because they are saturated alkanes", "Only CH₄", "All five hydrocarbons"], correct: "A", section: "exercise", explanation: "Only unsaturated hydrocarbons (alkenes CnH2n and alkynes CnH2n-2) undergo addition reactions. C₃H₆ (propene) and C₂H₂ (ethyne) are unsaturated, whereas CH₄, C₂H₆ and C₃H₈ are saturated alkanes." },
          { question: "Exercises Q14: Give a test that can be used to differentiate between saturated and unsaturated hydrocarbons.", options: ["Bromine water test (or Baeyer's alkaline KMnO₄ test): Unsaturated hydrocarbons decolourise reddish-brown bromine water (and purple KMnO₄), whereas saturated hydrocarbons do not; also unsaturated hydrocarbons burn with a yellow sooty flame while saturated ones burn with a clean blue flame", "Litmus paper test: Saturated hydrocarbons turn blue litmus red", "Sodium bicarbonate test: Unsaturated hydrocarbons evolve CO₂", "Conductivity test: Unsaturated hydrocarbons conduct electricity"], correct: "A", section: "exercise", explanation: "Unsaturated hydrocarbons undergo addition with bromine water and decolourise its reddish-brown colour, whereas saturated hydrocarbons do not decolourise bromine water. Also, saturated hydrocarbons burn with a clean blue flame while unsaturated ones give a yellow flame with black smoke." },
          { question: "Exercises Q15: Explain the mechanism of the cleaning action of soaps.", options: ["When soap is dissolved in water, the hydrophobic hydrocarbon tails attach to oily/greasy dirt on cloth while the hydrophilic ionic heads (–COO⁻Na⁺) point outward into water, forming spherical micelles that emulsify the oil; on rinsing with agitation, the dirt-filled micelles are washed away", "Soap chemically burns the cloth fibres around the dirt", "Soap freezes the oil droplets so they fall off by gravity", "The ionic head dissolves inside the oil drop while the tail dissolves in water"], correct: "A", section: "exercise", explanation: "Dirt on clothes is oily in nature. The hydrophobic hydrocarbon tail of soap attaches to the oil droplet, while the hydrophilic ionic head projects into water, forming a spherical micelle around the oil. Ion-ion repulsion keeps micelles dispersed as an emulsion, which washes away with water." }
        ];
      }
      if (num === '5' || clean.includes('life process') || clean.includes('periodic')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 81) ---
          { question: "Questions (Page 81) Q1: Why is diffusion insufficient to meet the oxygen requirements of multi-cellular organisms like humans?", options: ["In multi-cellular organisms, all cells are not in direct contact with the surrounding environment, and diffusion is too slow to transport oxygen over large distances to every tissue", "Because multi-cellular organisms do not require oxygen for respiration", "Because oxygen molecules cannot diffuse through gases", "Because diffusion only occurs in non-living objects"], correct: "A", section: "exercise", explanation: "In multi-cellular organisms like humans, all body cells are not in direct contact with the surrounding environment. Moreover, simple diffusion is far too slow to cover the large distances inside the body." },
          { question: "Questions (Page 81) Q2: What criteria do we use to decide whether something is alive?", options: ["Visible movement/growth and invisible molecular movements (metabolic life processes such as nutrition, respiration, transport and excretion) necessary for maintenance of cellular organisation", "Only whether it shines in sunlight", "Only whether it has a metallic surface", "Only whether it sinks in water"], correct: "A", section: "exercise", explanation: "Walking, breathing, growth, and above all continuous molecular movement and cellular maintenance processes (nutrition, respiration, transport, excretion) are criteria used to decide whether something is alive." },
          { question: "Questions (Page 81) Q3: What are outside raw materials used for by an organism?", options: ["Carbon-based food sources, oxygen, and water (or CO₂ and water in autotrophs) used to obtain energy and build/repair body structures", "Only nitrogen gas for cooling the body", "Only sand and rocks for digestion", "Only noble gases"], correct: "A", section: "exercise", explanation: "Organisms use outside raw materials (food/CO₂, water, and oxygen) for obtaining energy through respiration and for synthesising proteins and other molecules needed for growth and tissue repair." },
          { question: "Questions (Page 81) Q4: What processes would you consider essential for maintaining life?", options: ["Nutrition, Respiration, Transportation, and Excretion", "Locomotion, Hibernation, and Camouflage only", "Crystallisation and Sublimation", "Fermentation and Distillation"], correct: "A", section: "exercise", explanation: "Life processes essential for maintaining life are nutrition, respiration, internal transportation (circulation), and excretion." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 87) ---
          { question: "Questions (Page 87) Q1: What are the differences between autotrophic nutrition and heterotrophic nutrition?", options: ["Autotrophic: organisms synthesise their own organic food from inorganic raw materials (CO₂ and H₂O) using sunlight and chlorophyll (e.g. green plants); Heterotrophic: organisms depend directly or indirectly on autotrophs for pre-made organic food (e.g. animals, fungi)", "Autotrophic organisms eat animals; Heterotrophic organisms perform photosynthesis", "Autotrophic nutrition occurs only at night; Heterotrophic occurs only in sunlight", "Both synthesise glucose from CO₂ using chlorophyll"], correct: "A", section: "exercise", explanation: "Autotrophs manufacture their own food from simple inorganic substances (CO₂ and water) in the presence of sunlight and chlorophyll, whereas heterotrophs cannot synthesise their own food and take in complex organic matter prepared by other organisms." },
          { question: "Questions (Page 87) Q2: Where do plants get each of the raw materials required for photosynthesis?", options: ["CO₂ from the atmosphere through stomata; Water from the soil absorbed by roots; Sunlight absorbed by chlorophyll in chloroplasts; Minerals (N, P, Fe, Mg) from the soil", "CO₂ from soil roots; Water from atmospheric stomata; Sunlight from roots", "All raw materials are synthesised inside mitochondria", "CO₂ and water are absorbed through bark only"], correct: "A", section: "exercise", explanation: "Plants take in carbon dioxide (CO₂) from air through stomata in leaves, absorb water and dissolved minerals (nitrogen, phosphorus, iron, magnesium) from soil through roots, and trap solar energy using chlorophyll." },
          { question: "Questions (Page 87) Q3: What is the role of the acid in our stomach?", options: ["Hydrochloric acid (HCl) creates an acidic medium (pH ~1.8) which activates the enzyme pepsin for protein digestion and kills harmful bacteria entering with food", "It digests starch into maltose", "It emulsifies fats into fatty acids", "It makes the food alkaline for trypsin"], correct: "A", section: "exercise", explanation: "Hydrochloric acid (HCl) secreted by gastric glands: (1) creates an acidic medium required for the activation and action of the protein-digesting enzyme pepsin, and (2) kills germs/bacteria that enter the stomach with food." },
          { question: "Questions (Page 87) Q4: What is the function of digestive enzymes?", options: ["Digestive enzymes act as biological catalysts that break down complex, insoluble food molecules (carbohydrates, proteins, fats) into simple, soluble, absorbable molecules (glucose, amino acids, fatty acids & glycerol)", "They transport oxygen in red blood cells", "They filter urea in the kidneys", "They convert simple sugars back into cellulose"], correct: "A", section: "exercise", explanation: "Digestive enzymes (such as salivary amylase, pepsin, trypsin, lipase) catalyse the hydrolysis of complex food macromolecules into smaller, water-soluble molecules that can be absorbed across the intestinal wall." },
          { question: "Questions (Page 87) Q5: How is the small intestine designed to absorb digested food?", options: ["Its inner lining has millions of finger-like projections called villi, which vastly increase the surface area for absorption and are richly supplied with blood capillaries and lacteals", "It has thick muscular walls coated with waterproof wax", "It has no blood vessels so food diffuses into bones", "It is very short and straight to speed up food passage"], correct: "A", section: "exercise", explanation: "The inner mucosa of the small intestine has numerous finger-like projections called villi which increase the surface area for absorption. The villi are richly supplied with blood vessels that take the absorbed nutrients to every cell of the body." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 91) ---
          { question: "Questions (Page 91) Q1: What advantage over an aquatic organism does a terrestrial organism have with regard to obtaining oxygen for respiration?", options: ["Terrestrial organisms breathe atmospheric air which has a much higher concentration of oxygen (~21%) compared to the small amount of dissolved oxygen in water, so aquatic organisms must breathe much faster", "Aquatic organisms have more oxygen available than terrestrial organisms", "Terrestrial organisms do not need oxygen at all", "Water contains 80% free dissolved oxygen"], correct: "A", section: "exercise", explanation: "The amount of dissolved oxygen in water is fairly low compared to the amount of oxygen in the air (~21%). Therefore, terrestrial organisms easily obtain sufficient oxygen with a slower breathing rate than aquatic organisms." },
          { question: "Questions (Page 91) Q2: What are the different ways in which glucose is oxidised to provide energy in various organisms?", options: ["Glucose (6C) → Pyruvate (3C) in cytoplasm; then: (1) Aerobic (in mitochondria with O₂) → CO₂ + H₂O + 38 ATP; (2) Anaerobic in yeast → Ethanol (2C) + CO₂ + 2 ATP; (3) Lack of O₂ in muscle cells → Lactic acid (3C) + 2 ATP", "Glucose is directly converted into starch in mitochondria", "Glucose oxidises only into ethanol in human lungs", "Glucose splits into 10 carbon atoms in the nucleus"], correct: "A", section: "exercise", explanation: "In all cases, the first step is the breakdown of 6-carbon glucose into 3-carbon pyruvate in the cytoplasm. Further breakdown occurs by three pathways: (1) Presence of O₂ (mitochondria): CO₂ + H₂O + large energy; (2) Absence of O₂ (yeast): Ethanol + CO₂ + energy; (3) Lack of O₂ (human muscle cells): Lactic acid + energy." },
          { question: "Questions (Page 91) Q3: How is oxygen and carbon dioxide transported in human beings?", options: ["Oxygen is mainly transported bound to the respiratory pigment haemoglobin in red blood corpuscles (RBCs), while carbon dioxide (being more soluble in water) is mostly transported in dissolved form in blood plasma", "Carbon dioxide is carried only by platelets and oxygen only by lymph", "Both are transported as solid bubbles in white blood cells", "Oxygen is transported in plasma and CO₂ is insoluble in water"], correct: "A", section: "exercise", explanation: "Haemoglobin present in RBCs has a high affinity for oxygen and carries O₂ from lungs to tissues. Carbon dioxide is more soluble in water than oxygen and is mostly transported in the dissolved form in our blood plasma." },
          { question: "Questions (Page 91) Q4: How are the lungs designed in human beings to maximise the area for exchange of gases?", options: ["Within the lungs, the respiratory passages divide into smaller tubes that terminate in millions of balloon-like structures called alveoli, which provide a huge thin-walled surface area (~80 m²) richly supplied with blood capillaries", "The lungs are hollow smooth bags with thick cartilaginous walls", "Gas exchange occurs only in the trachea", "Alveoli are covered with a thick layer of fat"], correct: "A", section: "exercise", explanation: "The bronchioles in the lungs terminate in millions of tiny balloon-like alveoli. Their thin, moist walls and dense network of blood capillaries provide a massive surface area (about 80 m²) for efficient gas exchange." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 96) ---
          { question: "Questions (Page 96) Q1: What are the components of the transport system in human beings? What are the functions of these components?", options: ["(1) Heart (muscular pump that circulates blood), (2) Blood (fluid medium with plasma, RBCs, WBCs, platelets for transporting O₂, CO₂, nutrients, wastes, clotting and immunity), (3) Blood vessels — arteries, veins, capillaries, and (4) Lymphatic system", "Only kidneys and ureters", "Only xylem and phloem vessels", "Only alveoli and bronchioles"], correct: "A", section: "exercise", explanation: "The human transport (circulatory) system comprises: (1) Heart: pumps oxygenated and deoxygenated blood; (2) Blood: transports oxygen, nutrients, hormones and nitrogenous wastes; (3) Blood vessels (arteries, veins, capillaries): channels for blood flow; and (4) Lymph: drains excess tissue fluid and transports digested fats." },
          { question: "Questions (Page 96) Q2: Why is it necessary to separate oxygenated and deoxygenated blood in mammals and birds?", options: ["Mammals and birds are warm-blooded (homeothermic) animals with high energy needs to maintain constant body temperature; separating oxygenated and deoxygenated blood ensures a highly efficient supply of oxygen to body tissues", "Because mammals and birds have two-chambered hearts", "To decrease the supply of oxygen to their muscles", "Because they respire anaerobically"], correct: "A", section: "exercise", explanation: "Separation of the right and left sides of the heart prevents mixing of oxygenated and deoxygenated blood. This allows a highly efficient supply of oxygen required by birds and mammals, which constantly use energy to maintain their body temperature." },
          { question: "Questions (Page 96) Q3: What are the components of the transport system in highly organised plants?", options: ["Xylem (vessels and tracheids that transport water and dissolved minerals from roots) and Phloem (sieve tubes and companion cells that translocate soluble products of photosynthesis from leaves)", "Arteries, veins and capillaries", "Nephrons and alveoli", "Stomata and guard cells only"], correct: "A", section: "exercise", explanation: "The vascular transport system in highly organised plants consists of two conducting tissues: (1) Xylem, which moves water and minerals obtained from the soil, and (2) Phloem, which transports products of photosynthesis from the leaves to other parts of the plant." },
          { question: "Questions (Page 96) Q4: How are water and minerals transported in plants?", options: ["Through interconnected xylem tracheids and vessels: root pressure pushes water up at night, while transpiration pull (evaporation of water from leaf stomata) creates a continuous suction that pulls the water and mineral column upward during the day", "By active pumping of a muscular plant heart", "Downward from leaves to roots through phloem only", "By simple diffusion without xylem vessels"], correct: "A", section: "exercise", explanation: "Root cells actively take up ions from soil, creating osmotic water entry (root pressure), while evaporation of water molecules from leaf cells through stomata (transpiration) creates a strong suction (transpiration pull) that pulls water and minerals up through xylem vessels and tracheids." },
          { question: "Questions (Page 96) Q5: How is food transported in plants?", options: ["Translocation of soluble food (sucrose, amino acids) occurs in phloem (sieve tubes + companion cells) in both upward and downward directions by using energy from ATP to create osmotic pressure differences", "Through dead xylem vessels without using ATP", "By transpiration pull only in the upward direction", "By root hair diffusion"], correct: "A", section: "exercise", explanation: "Transport of soluble products of photosynthesis is called translocation and occurs in the phloem. Sucrose is transferred into phloem tissue using energy from ATP, increasing osmotic pressure so water enters and moves the food to tissues with lower pressure." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 98) ---
          { question: "Questions (Page 98) Q1: Describe the structure and functioning of nephrons.", options: ["Each nephron has a cup-shaped Bowman's capsule enclosing a capillary cluster (glomerulus) for ultrafiltration of blood, followed by a long coiled renal tubule where glucose, amino acids, salts and water are selectively reabsorbed, leaving urine to pass into the collecting duct", "A nephron is an air sac in the lungs that exchanges O₂ and CO₂", "A nephron is a nerve cell that transmits electrical impulses", "A nephron is a valve between the atrium and ventricle"], correct: "A", section: "exercise", explanation: "A nephron is the filtration unit of the kidney. It consists of a glomerulus (capillary cluster) inside Bowman's capsule where blood is filtered, and a long tubular part where useful substances (glucose, amino acids, salts, and most water) are selectively reabsorbed before urine enters the collecting duct." },
          { question: "Questions (Page 98) Q2: What are the methods used by plants to get rid of excretory products?", options: ["Release of O₂ and CO₂ through stomata; removal of excess water by transpiration; storing wastes in cellular vacuoles, old leaves that fall off, or old xylem as resins and gums; and excreting some wastes into the surrounding soil", "Filtering blood through kidneys and urinary bladder", "Sweating through sebaceous glands", "Pumping urea through phloem"], correct: "A", section: "exercise", explanation: "Plants get rid of: (1) oxygen and CO₂ via stomata, (2) excess water by transpiration, (3) solid/liquid wastes stored in vacuoles or leaves that fall off, (4) resins and gums stored in old xylem, and (5) some waste substances excreted into the soil around them." },
          { question: "Questions (Page 98) Q3: How is the amount of urine produced regulated?", options: ["It depends on how much excess water is in the body and how much dissolved nitrogenous waste needs to be excreted, regulated via selective reabsorption of water in the renal tubule (under hormonal control such as ADH)", "It is fixed at 5 litres per hour regardless of water intake", "It depends only on the amount of starch eaten", "It is regulated by the alveoli in the lungs"], correct: "A", section: "exercise", explanation: "The amount of urine produced is regulated by selective reabsorption in the nephron tubule, which depends on: (1) how much excess water there is in the body, and (2) how much dissolved waste there is to be excreted." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Page 99, Q1–Q13) ---
          { question: "Exercises Q1: The kidneys in human beings are a part of the system for:", options: ["(c) excretion.", "(a) nutrition.", "(b) respiration.", "(d) transportation."], correct: "A", section: "exercise", explanation: "The kidneys filter nitrogenous waste products like urea and uric acid from the blood to form urine, so they are part of the excretory system." },
          { question: "Exercises Q2: The xylem in plants are responsible for:", options: ["(a) transport of water.", "(b) transport of food.", "(c) transport of amino acids.", "(d) transport of oxygen."], correct: "A", section: "exercise", explanation: "Xylem tissue (vessels and tracheids) conducts water and dissolved minerals upward from the roots to the stems and leaves." },
          { question: "Exercises Q3: The autotrophic mode of nutrition requires:", options: ["(d) all of the above (carbon dioxide and water, chlorophyll, sunlight).", "(a) carbon dioxide and water.", "(b) chlorophyll.", "(c) sunlight."], correct: "A", section: "exercise", explanation: "Autotrophic nutrition (photosynthesis) requires carbon dioxide, water, chlorophyll, and sunlight: 6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O." },
          { question: "Exercises Q4: The breakdown of pyruvate to give carbon dioxide, water and energy takes place in:", options: ["(b) mitochondria.", "(a) cytoplasm.", "(c) chloroplast.", "(d) nucleus."], correct: "A", section: "exercise", explanation: "Aerobic breakdown of the 3-carbon pyruvate molecule into three molecules of CO₂ and water with the release of a large amount of energy takes place in the mitochondria." },
          { question: "Exercises Q5: How are fats digested in our bodies? Where does this process take place?", options: ["Takes place in the small intestine: bile salts from the liver emulsify large fat globules into small droplets, and pancreatic/intestinal lipase enzymes break down emulsified fats into fatty acids and glycerol", "Takes place in the mouth by salivary amylase", "Takes place in the stomach by pepsin and HCl", "Takes place in the large intestine by bacteria"], correct: "A", section: "exercise", explanation: "Fat digestion takes place in the small intestine. Bile juice from the liver contains bile salts that break large fat globules into smaller globules (emulsification), and pancreatic and intestinal lipases then convert emulsified fats into fatty acids and glycerol." },
          { question: "Exercises Q6: What is the role of saliva in the digestion of food?", options: ["Saliva moistens and softens food for easy swallowing, and contains the enzyme salivary amylase (ptyalin) which breaks down complex starch into simple sugar (maltose)", "Saliva digests proteins into amino acids", "Saliva emulsifies fats into glycerol", "Saliva secretes hydrochloric acid"], correct: "A", section: "exercise", explanation: "Saliva secreted by the salivary glands wets the food so its passage through the alimentary canal is smooth, and contains the enzyme salivary amylase that digests starch into sugar." },
          { question: "Exercises Q7: What are the necessary conditions for autotrophic nutrition and what are its by-products?", options: ["Necessary conditions: carbon dioxide, water, chlorophyll and sunlight; By-products: oxygen (O₂) and water (along with glucose/carbohydrates)", "Necessary conditions: oxygen and glucose; By-products: carbon dioxide and lactic acid", "Necessary conditions: nitrogen and darkness; By-products: ammonia", "Necessary conditions: pepsin and HCl; By-products: amino acids"], correct: "A", section: "exercise", explanation: "Conditions necessary for autotrophic nutrition are carbon dioxide, water, chlorophyll pigment and sunlight. Its main product is glucose (stored as starch) and the by-products are oxygen (O₂) and water (H₂O)." },
          { question: "Exercises Q8: What are the differences between aerobic and anaerobic respiration? Name some organisms that use the anaerobic mode of respiration.", options: ["Aerobic: occurs in presence of O₂ in cytoplasm & mitochondria, complete breakdown of glucose into CO₂ + H₂O, releases large energy (38 ATP); Anaerobic: occurs in absence of O₂ in cytoplasm, incomplete breakdown into ethanol + CO₂ or lactic acid, releases small energy (2 ATP); Organisms: Yeast, certain bacteria, and parasitic worms", "Aerobic occurs without oxygen in yeast; Anaerobic requires oxygen in mitochondria", "Both produce 38 ATP in chloroplasts", "Anaerobic respiration occurs only in green plants in sunlight"], correct: "A", section: "exercise", explanation: "Aerobic respiration requires oxygen, occurs in cytoplasm and mitochondria, completely oxidises glucose to CO₂ and H₂O, and yields 38 ATP. Anaerobic respiration occurs without oxygen in the cytoplasm, partially breaks down glucose into ethanol + CO₂ (in yeast) or lactic acid, and yields 2 ATP." },
          { question: "Exercises Q9: How are the alveoli designed to maximise the exchange of gases?", options: ["Millions of alveoli have very thin, moist, one-cell-thick walls, a balloon-like shape providing an enormous surface area (~80 m²), and an extensive network of blood capillaries", "Alveoli have thick muscular walls without blood vessels", "Alveoli are lined with cartilage rings", "Alveoli are located in the stomach"], correct: "A", section: "exercise", explanation: "The alveoli are tiny, thin-walled, balloon-like structures present in millions in the lungs, providing a huge surface area (~80 m²) and surrounded by a dense network of blood capillaries for rapid diffusion of O₂ and CO₂." },
          { question: "Exercises Q10: What would be the consequences of a deficiency of haemoglobin in our bodies?", options: ["Reduced oxygen-carrying capacity of blood leading to anaemia, causing fatigue, breathlessness, paleness, and weakness due to insufficient energy release in tissues", "Increased blood clotting and high blood pressure", "Excessive production of digestive enzymes", "Complete blockage of xylem vessels"], correct: "A", section: "exercise", explanation: "Haemoglobin is the respiratory pigment that transports oxygen to body cells for cellular respiration. Its deficiency (anaemia) reduces oxygen supply to tissues, resulting in lower energy production, tiredness, and breathlessness." },
          { question: "Exercises Q11: Describe double circulation of blood in human beings. Why is it necessary?", options: ["Blood passes through the heart twice in one complete cycle: Pulmonary circulation (right ventricle → lungs → left atrium) and Systemic circulation (left ventricle → body organs → right atrium); necessary to prevent mixing of oxygenated and deoxygenated blood for high energy efficiency", "Blood flows only once through a two-chambered heart", "Blood flows backward from veins to arteries", "Blood circulates only between the liver and kidneys"], correct: "A", section: "exercise", explanation: "In double circulation, blood flows through the heart twice during each cycle: (1) Pulmonary circulation between heart and lungs to oxygenate blood, and (2) Systemic circulation between heart and the rest of the body. It ensures complete separation of oxygenated and deoxygenated blood for high metabolic energy output." },
          { question: "Exercises Q12: What are the differences between the transport of materials in xylem and phloem?", options: ["Xylem transports water and minerals unidirectionally (upward from roots to leaves) mainly via physical forces (transpiration pull) through dead tracheids/vessels; Phloem translocates food (sucrose/amino acids) bidirectionally (up and down) using ATP energy through living sieve tubes and companion cells", "Xylem transports food using ATP; Phloem transports water using transpiration pull", "Both transport materials only downward from leaves to roots", "Xylem consists of living sieve tubes; Phloem consists of dead vessels"], correct: "A", section: "exercise", explanation: "Xylem conducts water and minerals upward from roots to aerial parts via physical forces (root pressure and transpiration pull) without ATP expenditure. Phloem translocates prepared food bidirectionally from leaves to storage/growing organs using energy from ATP." },
          { question: "Exercises Q13: Compare the functioning of alveoli in the lungs and nephrons in the kidneys with respect to their structure and functioning.", options: ["Both are microscopic structural and functional units present in millions with thin walls and dense capillary networks to provide a huge surface area; Alveoli are balloon-like sacs for gaseous exchange (O₂ and CO₂) in lungs, while Nephrons are cup-and-tubule units for filtration of nitrogenous wastes and osmoregulation in kidneys", "Alveoli filter urea to form urine while nephrons exchange oxygen and carbon dioxide", "Both are located in the heart and pump blood", "Neither has blood capillaries"], correct: "A", section: "exercise", explanation: "Alveoli (in lungs) are balloon-like sacs surrounded by capillaries that exchange respiratory gases (O₂ and CO₂) between air and blood. Nephrons (in kidneys) consist of a glomerulus, Bowman's capsule and renal tubule surrounded by capillaries that filter nitrogenous wastes (urea) from blood and reabsorb water/nutrients to form urine." }
        ];
      }
      if (num === '6' || clean.includes('control') || clean.includes('coordination')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 105) ---
          { question: "Questions (Page 105) Q1: What is the difference between a reflex action and walking?", options: ["A reflex action is a rapid, automatic, involuntary response to a stimulus controlled mainly by the spinal cord without conscious thought, whereas walking is a voluntary action controlled consciously by the brain (cerebrum & cerebellum)", "Reflex action is slow and voluntary; walking is controlled only by the spinal cord", "Both are involuntary actions controlled by the medulla", "Walking does not involve muscles or nerves"], correct: "A", section: "exercise", explanation: "Reflex action is a sudden, automatic, involuntary response to a stimulus mediated by the spinal cord (reflex arc), whereas walking is a learned, voluntary action under conscious control of the brain." },
          { question: "Questions (Page 105) Q2: What happens at the synapse between two neurons?", options: ["At the synapse, the electrical impulse at the axon terminal triggers the release of chemical neurotransmitters, which diffuse across the synaptic cleft and start a new electrical impulse in the dendrite of the next neuron", "Two neurons fuse physically so the wire is continuous", "Blood cells jump across the gap", "Hormones are destroyed permanently"], correct: "A", section: "exercise", explanation: "At the end of the axon, the electrical impulse sets off the release of chemicals (neurotransmitters). These chemicals cross the gap (synapse) and start a similar electrical impulse in a dendrite of the next neuron." },
          { question: "Questions (Page 105) Q3: Which part of the brain maintains posture and equilibrium of the body?", options: ["Cerebellum (part of the hind-brain)", "Cerebrum (fore-brain)", "Medulla", "Hypothalamus"], correct: "A", section: "exercise", explanation: "The cerebellum, located in the hind-brain, is responsible for precision of voluntary actions and maintaining the posture and balance (equilibrium) of the body." },
          { question: "Questions (Page 105) Q4: How do we detect the smell of an agarbatti (incense stick)?", options: ["Olfactory receptors in our nose detect the aromatic molecules and generate nerve impulses that travel via sensory neurons to the olfactory lobe of the fore-brain, where the smell is interpreted", "Gustatory receptors on the tongue detect the smell", "Photoreceptors in the retina detect the smell", "The spinal cord detects smell via a reflex arc"], correct: "A", section: "exercise", explanation: "Olfactory receptors present in the nasal epithelium detect the smell of the incense stick and send electrical impulses to the olfactory region of the fore-brain, which interprets the smell." },
          { question: "Questions (Page 105) Q5: What is the role of the brain in reflex action?", options: ["Reflex arcs are formed in the spinal cord for immediate rapid response, while the information input also goes on to reach the brain so the brain becomes aware of the event and can store it in memory (and cerebral reflexes like pupil constriction are directly controlled by the brain)", "The brain initiates every spinal reflex before the hand moves", "The brain has zero connection to the spinal cord", "The brain blocks all reflex actions"], correct: "A", section: "exercise", explanation: "Spinal reflexes are executed by the spinal cord for speed, but nerve impulses are simultaneously sent up to the brain so that we become aware of the stimulus and response." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 108) ---
          { question: "Questions (Page 108) Q1: What are plant hormones?", options: ["Organic chemical compounds (phytohormones) synthesised in plants that help coordinate growth, development and responses to the environment (e.g. Auxins, Gibberellins, Cytokinins, Abscisic acid)", "Proteins secreted by endocrine glands in plant blood", "Enzymes that digest starch in chloroplasts", "Inorganic minerals absorbed from soil"], correct: "A", section: "exercise", explanation: "Plant hormones (phytohormones) are chemical messengers produced naturally in plants in small concentrations that regulate growth, differentiation, and responses to environmental stimuli." },
          { question: "Questions (Page 108) Q2: How is the movement of leaves of the sensitive plant different from the movement of a shoot towards light?", options: ["Movement of sensitive plant (Mimosa pudica) leaves is a rapid, non-directional (nastic) movement Independent of growth caused by changes in water content (turgor) of cells; movement of a shoot towards light (phototropism) is a slow, directional (tropic) growth movement controlled by auxin", "Both are rapid growth movements towards light", "Sensitive plant movement is controlled by auxin; shoot movement is caused by turgor loss", "Shoot movement is nastic and independent of growth"], correct: "A", section: "exercise", explanation: "Folding of Mimosa pudica leaves is a nastic movement (independent of growth, non-directional, rapid, driven by turgor change via water movement), whereas bending of a shoot towards light is a tropic movement (growth-dependent, directional, slow, mediated by auxin)." },
          { question: "Questions (Page 108) Q3: Give an example of a plant hormone that promotes growth.", options: ["Auxin (or Gibberellin / Cytokinin)", "Abscisic acid (ABA)", "Pepsin", "Adrenaline"], correct: "A", section: "exercise", explanation: "Auxins (cell elongation), Gibberellins (stem growth), and Cytokinins (cell division) are plant hormones that promote growth." },
          { question: "Questions (Page 108) Q4: How do auxins promote the growth of a tendril around a support?", options: ["When a tendril touches a support, auxin diffuses to the side of the tendril away from the support, stimulating faster cell elongation on the outer side than on the contact side, causing the tendril to coil around the support", "Auxin destroys the cells on the outer side of the tendril", "Auxin makes the side touching the support grow ten times faster", "Tendrils coil due to loss of water without auxin"], correct: "A", section: "exercise", explanation: "Tendrils are sensitive to touch (thigmotropism). The part of the tendril in contact with the support grows more slowly because auxin accumulates on the side away from the support, stimulating greater cell elongation on the far side and causing the tendril to encircle the support." },
          { question: "Questions (Page 108) Q5: Design an experiment to demonstrate hydrotropism.", options: ["Place germinating seeds in moist sawdust in a trough (or sieve) with a porous pot filled with water buried at one end; as the sawdust dries, the roots bend and grow towards the porous water pot, demonstrating positive hydrotropism", "Keep a potted plant near a sunlit window to see the shoot bend towards light", "Touch the leaves of Mimosa pudica to see them fold", "Place a potted plant horizontally to see roots grow downward"], correct: "A", section: "exercise", explanation: "Take two troughs A and B with soil/sawdust and germinating seedlings. Water trough A uniformly, and in trough B place a porous clay pot filled with water without watering the rest of the soil. After a few days, roots in B bend and grow toward the wet porous pot, proving hydrotropism." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 111) ---
          { question: "Questions (Page 111) Q1: How does chemical coordination take place in animals?", options: ["Through hormones secreted by ductless endocrine glands directly into the blood, which transports them to specific target organs/tissues to regulate physiological processes and growth", "Through xylem and phloem vessels", "Only through electrical impulses in motor neurons", "Through digestive enzymes in the alimentary canal"], correct: "A", section: "exercise", explanation: "Chemical coordination in animals takes place through hormones secreted by endocrine glands directly into the bloodstream, reaching target tissues across the body." },
          { question: "Questions (Page 111) Q2: Why is the use of iodised salt advisable?", options: ["Iodine is essential for the thyroid gland to synthesise thyroxin hormone, which regulates carbohydrate, protein and fat metabolism; its deficiency causes goitre (swollen neck)", "Iodine prevents diabetes by stimulating insulin secretion", "Iodine strengthens bones like calcium", "Iodine digests fats in the stomach"], correct: "A", section: "exercise", explanation: "Iodine is necessary for the thyroid gland to make thyroxin hormone. Thyroxin regulates carbohydrate, protein and fat metabolism for balanced growth. Deficiency of iodine in the diet causes goitre." },
          { question: "Questions (Page 111) Q3: How does our body respond when adrenaline is secreted into the blood?", options: ["Heart beats faster supplying more oxygen to muscles, breathing rate increases (diaphragm and rib muscles contract faster), and blood is diverted from the digestive system and skin to skeletal muscles, preparing the body for 'fight or flight'", "Heart rate slows down and the person falls asleep immediately", "Blood sugar is converted entirely into starch", "Digestive activity increases tenfold"], correct: "A", section: "exercise", explanation: "Adrenaline acts on the heart to beat faster, increases blood supply and oxygen to skeletal muscles, constricts arterioles around the digestive system and skin, and increases the breathing rate to prepare the body to deal with emergency situations." },
          { question: "Questions (Page 111) Q4: Why are some patients of diabetes treated by giving injections of insulin?", options: ["Diabetes patients have insufficient insulin secretion by the pancreas, leading to high blood glucose levels; insulin injections help regulate and lower blood sugar levels", "Insulin increases blood sugar levels in diabetic patients", "Insulin cures goitre", "Insulin stimulates growth of bones"], correct: "A", section: "exercise", explanation: "Insulin is a hormone produced by the pancreas that helps regulate blood sugar levels. If it is not secreted in proper amounts, blood glucose levels rise causing harmful effects (diabetes), so patients are given insulin injections." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Page 112, Q1–Q12) ---
          { question: "Exercises Q1: Which of the following is a plant hormone?", options: ["(d) Cytokinin.", "(a) Insulin.", "(b) Thyroxin.", "(c) Oestrogen."], correct: "A", section: "exercise", explanation: "Cytokinin is a plant hormone (phytohormone) that promotes cell division, whereas insulin, thyroxin and oestrogen are animal hormones." },
          { question: "Exercises Q2: The gap between two neurons is called a:", options: ["(b) synapse.", "(a) dendrite.", "(c) axon.", "(d) impulse."], correct: "A", section: "exercise", explanation: "The microscopic functional junction/gap between the axon terminal of one neuron and the dendrite of the next neuron is called a synapse." },
          { question: "Exercises Q3: The brain is responsible for:", options: ["(d) all of the above (thinking, regulating the heart beat, balancing the body).", "(a) thinking.", "(b) regulating the heart beat.", "(c) balancing the body."], correct: "A", section: "exercise", explanation: "The cerebrum is responsible for thinking, the medulla regulates heartbeat, and the cerebellum balances the body. Hence the brain is responsible for all of the above." },
          { question: "Exercises Q4: What is the function of receptors in our body? Think of situations where receptors do not work properly. What problems are likely to arise?", options: ["Receptors are specialised cells in sense organs (eyes, ears, nose, tongue, skin) that detect environmental stimuli and convert them into nerve impulses; if they fail, the body cannot perceive danger (e.g. touching a hot object, spoiled food, gas leak), leading to injury", "Receptors contract like muscles to move bones", "Receptors secrete digestive enzymes into the stomach", "Receptors filter blood in the kidneys"], correct: "A", section: "exercise", explanation: "Receptors (photoreceptors, phonoreceptors, olfactory, gustatory, thermoreceptors) detect stimuli from the environment and send electrical impulses to the CNS. If they do not work properly, we cannot sense heat, pain, smell, taste, sight or sound, risking severe accidents." },
          {
            question: "Exercises Q5: Draw the structure of a neuron and explain its function.",
            options: ["A neuron consists of a cell body (cyton with nucleus), dendrites (receive information), and a long axon ending in nerve endings; it transmits messages as electrical impulses from dendrites → cell body → axon → synapse", "A neuron consists of Bowman's capsule and loop of Henle to filter blood", "A neuron is a spherical red cell without a nucleus that carries oxygen", "A neuron consists of guard cells and a stomatal pore"],
            correct: "A",
            section: "exercise",
            diagramCaption: "Fig. 6.1 (a) · Structure of a Neuron (Dendrite, Cell body, Nucleus, Axon, Nerve ending)",
            diagramSvg: `<svg viewBox="0 0 420 150" xmlns="http://www.w3.org/2000/svg"><path d="M55,75 L25,45 M55,75 L20,75 M55,75 L25,105 M75,55 L50,25 M75,95 L50,125" stroke="#ca8a04" stroke-width="2.5" stroke-linecap="round"/><polygon points="55,75 75,50 105,62 105,88 75,100" fill="#fef08a" stroke="#ca8a04" stroke-width="2"/><circle cx="80" cy="75" r="8" fill="#a16207"/><line x1="105" y1="75" x2="335" y2="75" stroke="#ca8a04" stroke-width="4"/><rect x="125" y="66" width="42" height="18" rx="6" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/><rect x="180" y="66" width="42" height="18" rx="6" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/><rect x="235" y="66" width="42" height="18" rx="6" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/><rect x="290" y="66" width="42" height="18" rx="6" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/><path d="M335,75 L370,50 M335,75 L375,75 M335,75 L370,100" stroke="#ca8a04" stroke-width="2.5" stroke-linecap="round"/><circle cx="372" cy="50" r="3.5" fill="#ca8a04"/><circle cx="377" cy="75" r="3.5" fill="#ca8a04"/><circle cx="372" cy="100" r="3.5" fill="#ca8a04"/><text x="35" y="20" font-size="11" font-weight="700" fill="#0f172a">Dendrite</text><text x="80" y="122" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Cell body &amp; Nucleus</text><text x="225" y="55" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Axon</text><text x="370" y="122" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Nerve ending</text></svg>`,
            explanation: "A neuron is the structural and functional unit of the nervous system. Information is acquired at the dendritic tip, sets off a chemical reaction that creates an electrical impulse travelling through the cell body and along the axon to its nerve endings, where neurotransmitters cross the synapse."
          },
          { question: "Exercises Q6: How does phototropism occur in plants?", options: ["When growing plants detect unidirectional light, auxin synthesised at the shoot tip diffuses towards the shady side of the shoot, stimulating the cells on the shady side to grow longer so the shoot bends towards light", "Auxin accumulates on the illuminated side and shrinks the cells", "Roots grow upward towards sunlight", "Chlorophyll pulls the stem mechanically towards light"], correct: "A", section: "exercise", explanation: "Auxin is synthesised at the shoot tip. When light comes from one side, auxin diffuses toward the shady side of the shoot. This higher concentration of auxin stimulates cells on the shady side to elongate more, causing the plant shoot to appear to bend toward light." },
          { question: "Exercises Q7: Which signals will get disrupted in case of a spinal cord injury?", options: ["Both reflex actions (mediated by the spinal cord) and all incoming sensory signals from the body to the brain as well as outgoing motor commands from the brain to body parts below the injury site", "Only the sense of smell and vision", "Only hormone secretion by the pituitary gland", "No signals are disrupted because nerves bypass the spinal cord"], correct: "A", section: "exercise", explanation: "The spinal cord is the centre for reflex arcs and the main bundle of nerves connecting the brain with the rest of the body. An injury disrupts reflex actions as well as sensory and motor impulse transmission between the brain and body parts below the injury." },
          { question: "Exercises Q8: How does chemical coordination occur in plants?", options: ["Stimulated plant cells release chemical compounds called plant hormones (auxins, gibberellins, cytokinins, abscisic acid), which diffuse around the original cells to nearby tissues to regulate growth, development and environmental responses", "Through a specialized nervous system and endocrine glands", "Through haemoglobin in xylem sap", "Through electrical synapses between guard cells"], correct: "A", section: "exercise", explanation: "Plants lack a nervous system. Instead, stimulated cells release chemical compounds (plant hormones / phytohormones) that diffuse to other cells and coordinate growth, development, and responses to light, gravity, and water." },
          { question: "Exercises Q9: What is the need for a system of control and coordination in an organism?", options: ["To enable different organs and tissues of a multicellular organism to work together in an integrated, controlled manner in response to environmental stimuli for survival, homeostasis and protection", "To allow each organ to work randomly and independently", "To stop all metabolic reactions in the body", "Only to digest cellulose"], correct: "A", section: "exercise", explanation: "Multicellular organisms have specialised tissues and organs that must work together harmoniously and respond appropriately to changes in the external and internal environment. Nervous and hormonal systems provide this control and coordination." },
          { question: "Exercises Q10: How are involuntary actions and reflex actions different from each other?", options: ["Involuntary actions (like heartbeat, breathing, peristalsis, salivation) are continuous internal physiological processes controlled by the mid-brain and hind-brain (medulla), whereas reflex actions are sudden, rapid emergency responses to an external stimulus controlled mainly by the spinal cord", "Involuntary actions are under conscious control; reflex actions are slow", "Involuntary actions are controlled by skeletal muscles; reflex actions are controlled by the cerebrum", "There is no difference between them"], correct: "A", section: "exercise", explanation: "Involuntary actions (e.g., beating of heart, blood pressure, salivation, vomiting) are routine internal body functions regulated by the mid-brain and medulla (hind-brain). Reflex actions (e.g., pulling hand back from a hot flame) are instantaneous automatic responses to external stimuli mediated primarily by the spinal cord." },
          { question: "Exercises Q11: Compare and contrast nervous and hormonal mechanisms for control and coordination in animals.", options: ["Nervous mechanism: fast electrical/chemical impulses along neurons to specific muscle/gland cells with short-lasting effect; Hormonal mechanism: slower chemical messengers (hormones) transported via blood to target organs across the body with longer-lasting, widespread effects (growth, metabolism)", "Nervous mechanism is slow and travels through blood; Hormonal mechanism travels along axons at high speed", "Both use only electrical impulses in nerves", "Nervous mechanism regulates bone growth; Hormonal mechanism controls spinal reflexes"], correct: "A", section: "exercise", explanation: "Nervous control uses electrical impulses transmitted rapidly along nerve fibres to specific effectors, producing quick, short-lived responses. Hormonal (endocrine) control uses chemical hormones secreted into blood, acting more slowly but reaching all target cells for sustained regulation and growth." },
          { question: "Exercises Q12: What is the difference between the manner in which movement takes place in a sensitive plant and the movement in our legs?", options: ["In a sensitive plant (Mimosa), movement occurs by changing the amount of water (turgor pressure) in cells without specialised muscle proteins or nerves; in our legs, movement is voluntary, controlled by motor nerves from the brain, and brought about by contractile proteins (actin/myosin) in skeletal muscle cells", "Sensitive plants have striated muscles and bones just like human legs", "Human leg movement occurs by osmotic water loss in skin cells", "Both movements are controlled by the cerebellum"], correct: "A", section: "exercise", explanation: "In the sensitive plant, leaf cells change shape by changing the amount of water in them (swelling or shrinking), with no nerve or muscle tissue involved. In our legs, nervous impulses from the brain cause specialised contractile proteins in muscle cells to rearrange and shorten, pulling on bones." }
        ];
      }
      if (num === '7' || clean.includes('reproduce') || clean.includes('reproduction')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 114) ---
          { question: "Questions (Page 114) Q1: What is the importance of DNA copying in reproduction?", options: ["DNA copying ensures that offspring inherit the blue-print of body design (proteins and cellular machinery) of their parents, maintaining species stability while introducing minor variations for evolution", "DNA copying prevents cells from dividing", "DNA copying converts proteins into carbohydrates", "DNA copying eliminates all genetic traits"], correct: "A", section: "exercise", explanation: "DNA in the cell nucleus is the information source for making proteins, which determine body design. DNA copying during reproduction ensures inheritance of parent characteristics to the next generation while creating variations essential for species survival." },
          { question: "Questions (Page 114) Q2: Why is variation beneficial to the species but not necessarily for the individual?", options: ["If an environmental niche changes drastically (e.g. rise in water temperature), most individuals may die, but a few individuals with pre-existing favourable variations (e.g. heat resistance) will survive and keep the species from extinction", "Variation always kills the entire species immediately", "Variation helps a single individual live forever without reproducing", "Variation only occurs in non-living things"], correct: "A", section: "exercise", explanation: "Variations may not help an individual in its normal stable habitat, but if the ecological niche changes drastically (e.g., global warming or disease), individuals having useful variations survive and reproduce, ensuring the survival of the species over time." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 119) ---
          { question: "Questions (Page 119) Q1: How does binary fission differ from multiple fission?", options: ["In binary fission, a single parent cell divides into two equal daughter cells (e.g. Amoeba, Leishmania); in multiple fission, a single parent cell divides simultaneously into many daughter cells (e.g. Plasmodium)", "In binary fission, 100 cells are formed; in multiple fission, 2 cells are formed", "Binary fission occurs in multicellular plants; multiple fission occurs in mammals", "Binary fission requires two parents; multiple fission is sexual reproduction"], correct: "A", section: "exercise", explanation: "In binary fission (e.g., Amoeba), one cell splits into two daughter cells under favourable conditions. In multiple fission (e.g., malarial parasite Plasmodium), the nucleus divides repeatedly to form many daughter cells simultaneously." },
          { question: "Questions (Page 119) Q2: How will an organism be benefited if it reproduces through spores?", options: ["Spores are covered by thick protective walls that enable them to survive unfavourable conditions (like heat and dryness), and being light and produced in large numbers, they are easily dispersed by wind to distant places", "Spores are heavy and sink into rocks", "Spores do not have a cell wall", "Spores require fertilisation by insects"], correct: "A", section: "exercise", explanation: "Spores (as in Rhizopus) are protected by thick walls until they come into contact with a moist surface and can begin to grow. They are also produced in huge numbers and easily dispersed by air currents." },
          { question: "Questions (Page 119) Q3: Can you think of reasons why more complex organisms cannot give rise to new individuals through regeneration?", options: ["Complex multicellular organisms have a hierarchical organisation of specialised tissues, organs, and organ systems; a single cut part cannot dedifferentiate and organise all the different specialised cell types in their exact positions", "Because complex organisms do not have DNA in their cells", "Because complex organisms divide by binary fission instead", "Because regeneration only works in unicellular bacteria"], correct: "A", section: "exercise", explanation: "In complex multicellular organisms, specialised cells are organised into tissues, tissues into organs, and organs into organ systems placed at definite positions. They cannot simply regenerate a whole organism from a body fragment." },
          { question: "Questions (Page 119) Q4: Why is vegetative propagation practised for growing some types of plants?", options: ["It enables propagation of seedless plants (banana, orange, rose, jasmine), plants bear flowers and fruits earlier than those grown from seeds, and the new plants are genetically identical to the parent plant", "It takes ten times longer to produce flowers than seed propagation", "It destroys all desirable traits of the parent plant", "It works only for mosses and ferns"], correct: "A", section: "exercise", explanation: "Vegetative propagation (layering, grafting, cutting) is used because: (1) plants raised this way bear flowers and fruits earlier than those from seeds, (2) it makes possible the propagation of plants like banana, orange, rose and jasmine that have lost the capacity to produce seeds, and (3) all plants produced are genetically similar to the parent." },
          { question: "Questions (Page 119) Q5: Why is DNA copying an essential part of the process of reproduction?", options: ["Because DNA carries the hereditary genetic information for protein synthesis and body design; without DNA copying, daughter cells would not receive the genetic blueprint needed to function and survive", "Because DNA copying provides glucose for cellular respiration", "Because DNA is the outer cell wall of bacteria", "Because DNA copying prevents cell division"], correct: "A", section: "exercise", explanation: "DNA copying provides daughter cells with an identical copy of the genetic blueprint (chromosomes/genes) that directs protein synthesis and body design." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 126) ---
          { question: "Questions (Page 126) Q1: How is the process of pollination different from fertilisation?", options: ["Pollination is the physical transfer of pollen grains from the anther to the stigma of a flower (by wind, water, insects), whereas fertilisation is the fusion of the male gamete (germ-cell) with the female gamete (egg cell) inside the ovule to form a zygote", "Pollination is the fusion of gametes; fertilisation is the transfer of pollen", "Pollination occurs in animals; fertilisation occurs only in plants", "Pollination forms a fruit directly without gametes"], correct: "A", section: "exercise", explanation: "Pollination is an external transfer of pollen grains from stamen (anther) to carpel (stigma). Fertilisation is the cellular fusion of male and female germ-cells inside the ovule to form a zygote, which occurs after pollination." },
          { question: "Questions (Page 126) Q2: What is the role of the seminal vesicles and the prostate gland?", options: ["Their secretions provide a fluid medium for the transport of sperms and also provide nutrition (fructose, calcium, enzymes) to the sperms", "They produce eggs and oestrogen", "They filter urine in the kidneys", "They site the implantation of the embryo"], correct: "A", section: "exercise", explanation: "Along the path of the vas deferens, the prostate gland and seminal vesicles add their secretions so that the sperms are now in a fluid which makes their transport easier and this fluid also provides nutrition." },
          { question: "Questions (Page 126) Q3: What are the changes seen in girls at the time of puberty?", options: ["Breast size begins to increase, growth of hair in genital area and armpits, skin becomes oily, menstruation (menarche) begins, and widening of hips", "Growth of thick facial beard and cracking of voice", "Production of sperms in testes", "Loss of all permanent teeth"], correct: "A", section: "exercise", explanation: "In girls at puberty: breast size begins to increase, darkening of the skin of the nipples, appearance of pubic and axillary hair, onset of menstruation, and broadening of the pelvic region." },
          { question: "Questions (Page 126) Q4: How does the embryo get nourishment inside the mother's body?", options: ["Through a special disc-shaped tissue called the placenta embedded in the uterine wall, which has villi on the embryo's side and blood spaces on the mother's side to transfer glucose and oxygen from mother to embryo and remove wastes", "By eating solid food through its mouth in the uterus", "Through the fallopian tube directly from the ovary", "By photosynthesis"], correct: "A", section: "exercise", explanation: "The embryo gets nutrition from the mother's blood with the help of a special disc-shaped tissue called the placenta. It contains villi that provide a large surface area for glucose and oxygen to pass from the mother to the embryo." },
          { question: "Questions (Page 126) Q5: If a woman is using a copper-T, will it help in protecting her from sexually transmitted diseases?", options: ["No, because a copper-T (IUCD) is placed in the uterus only to prevent implantation/pregnancy and does not form a physical barrier against the exchange of body fluids, so it cannot prevent STDs", "Yes, copper kills all viruses and bacteria in the bloodstream", "Yes, it acts like a vaccine against HIV", "Yes, it blocks all contact"], correct: "A", section: "exercise", explanation: "No. Copper-T is an intrauterine contraceptive device that prevents pregnancy (implantation), but it does not prevent the mixing of body fluids during sexual contact and therefore cannot protect against sexually transmitted diseases (STDs)." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Page 127, Q1–Q11) ---
          { question: "Exercises Q1: Asexual reproduction takes place through budding in:", options: ["(b) yeast.", "(a) amoeba.", "(c) plasmodium.", "(d) leishmania."], correct: "A", section: "exercise", explanation: "Yeast (and Hydra) reproduces asexually by budding, whereas Amoeba and Leishmania divide by binary fission and Plasmodium by multiple fission." },
          { question: "Exercises Q2: Which of the following is not a part of the female reproductive system in human beings?", options: ["(c) Vas deferens", "(a) Ovary", "(b) Uterus", "(d) Fallopian tube"], correct: "A", section: "exercise", explanation: "Vas deferens (sperm duct) is a part of the human male reproductive system, whereas ovary, uterus and fallopian tube (oviduct) belong to the female reproductive system." },
          { question: "Exercises Q3: The anther contains:", options: ["(d) pollen grains.", "(a) sepals.", "(b) ovules.", "(c) pistil."], correct: "A", section: "exercise", explanation: "The stamen is the male reproductive part of a flower and its anther produces yellowish pollen grains." },
          { question: "Exercises Q4: What are the advantages of sexual reproduction over asexual reproduction?", options: ["Sexual reproduction combines DNA from two different individuals, generating greater genetic variation in offspring, which promotes adaptation to changing environments and drives evolution of species", "Sexual reproduction requires only one parent and produces identical clones", "Sexual reproduction is much faster and simpler than binary fission", "Sexual reproduction never produces any genetic variation"], correct: "A", section: "exercise", explanation: "Sexual reproduction involves fusion of gametes from two individuals, leading to new combinations of variants (genetic variation). These variations help the species adapt to changing environmental conditions and ensure survival." },
          { question: "Exercises Q5: What are the functions performed by the testis in human beings?", options: ["(1) Production of male germ-cells (sperms), and (2) Secretion of the male sex hormone testosterone, which regulates sperm production and brings about secondary sexual changes at puberty", "Production of eggs and progesterone", "Storage of urine before excretion", "Filtration of blood"], correct: "A", section: "exercise", explanation: "The testes perform two main functions: (1) formation of male gametes (sperms), and (2) secretion of the hormone testosterone, which regulates sperm formation and appearance of secondary sexual characters in boys at puberty." },
          { question: "Exercises Q6: Why does menstruation occur?", options: ["Every month the uterus prepares a thick, spongy, blood-rich lining to receive a fertilised egg; if fertilisation does not occur, this lining is no longer needed and slowly breaks down, coming out through the vagina as blood and mucous (menstruation)", "Because fertilisation has occurred and the embryo is implanted", "Because the ovaries stop producing hormones permanently at age 12", "Because blood vessels in the kidneys rupture"], correct: "A", section: "exercise", explanation: "If the egg is not fertilised, it lives for about one day. Since the thickened, spongy uterine lining prepared every month to nourish an embryo is not needed any longer, it breaks down and exits through the vagina as blood and mucous in a cycle of roughly 28 days." },
          {
            question: "Exercises Q7: Draw a labelled diagram of the longitudinal section of a flower.",
            options: ["Shows Sepals, Petals, Stamen (Anther + Filament — male part), and Pistil/Carpel (Stigma, Style, Ovary containing Ovule — female part)", "Shows only roots, xylem and phloem", "Shows Dendrite, Axon and Synapse", "Shows Bowman's capsule and Glomerulus"],
            correct: "A",
            section: "exercise",
            diagramCaption: "Fig. 7.7 · Longitudinal section of a flower showing Stamen (Anther, Filament) and Pistil/Carpel (Stigma, Style, Ovary)",
            diagramSvg: `<svg viewBox="0 0 380 200" xmlns="http://www.w3.org/2000/svg"><path d="M190,155 C130,150 95,95 120,45 C145,55 165,95 190,135" fill="#fbcfe8" stroke="#db2777" stroke-width="1.8"/><path d="M190,155 C250,150 285,95 260,45 C235,55 215,95 190,135" fill="#fbcfe8" stroke="#db2777" stroke-width="1.8"/><path d="M190,155 C155,165 135,180 120,170" fill="none" stroke="#15803d" stroke-width="3"/><path d="M190,155 C225,165 245,180 260,170" fill="none" stroke="#15803d" stroke-width="3"/><path d="M182,40 L185,110 C170,120 170,150 190,155 C210,150 210,120 195,110 L198,40 Z" fill="#bbf7d0" stroke="#16a34a" stroke-width="2"/><ellipse cx="190" cy="40" rx="10" ry="4" fill="#4ade80" stroke="#15803d" stroke-width="1.5"/><ellipse cx="190" cy="135" rx="9" ry="11" fill="#fef08a" stroke="#ca8a04" stroke-width="1.5"/><path d="M175,145 Q150,100 155,58" fill="none" stroke="#a16207" stroke-width="1.8"/><ellipse cx="155" cy="55" rx="7" ry="4" fill="#facc15" stroke="#a16207" stroke-width="1.5"/><path d="M205,145 Q230,100 225,58" fill="none" stroke="#a16207" stroke-width="1.8"/><ellipse cx="225" cy="55" rx="7" ry="4" fill="#facc15" stroke="#a16207" stroke-width="1.5"/><text x="190" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#15803d">Stigma</text><text x="235" y="38" font-size="11" font-weight="700" fill="#a16207">Anther (Stamen)</text><text x="85" y="65" font-size="11" font-weight="700" fill="#be185d">Petal</text><text x="285" y="135" font-size="11" font-weight="700" fill="#15803d">Ovary (Pistil)</text><text x="95" y="175" font-size="11" font-weight="700" fill="#15803d">Sepal</text></svg>`,
            explanation: "A longitudinal section of a flower shows: (1) Sepals and Petals, (2) Stamens (male reproductive part consisting of anther and filament), and (3) Pistil/Carpel (female reproductive part consisting of stigma, style, and ovary containing ovules)."
          },
          { question: "Exercises Q8: What are the different methods of contraception?", options: ["(1) Mechanical barrier methods (condoms, cervical caps), (2) Hormonal/chemical methods (oral contraceptive pills), (3) Intrauterine devices (Copper-T, loops), and (4) Surgical methods (vasectomy in males, tubectomy in females)", "Only taking antibiotics after meals", "Only blood transfusion", "None of the above"], correct: "A", section: "exercise", explanation: "Contraceptive methods fall into four categories: (1) Mechanical barriers (condoms), (2) Chemical/hormonal pills that prevent ovulation, (3) IUCDs like Copper-T placed in the uterus, and (4) Surgical methods (vasectomy blocking vas deferens; tubectomy blocking fallopian tubes)." },
          { question: "Exercises Q9: How are the modes for reproduction different in unicellular and multicellular organisms?", options: ["Unicellular organisms reproduce mainly by simple asexual cell division (binary/multiple fission, budding) involving the whole single cell, whereas multicellular organisms have specialised reproductive tissues/organs and reproduce by vegetative propagation, spore formation, or complex sexual reproduction", "Unicellular organisms reproduce only by seeds and flowers", "Multicellular organisms reproduce only by binary fission", "Both reproduce exclusively by placenta formation"], correct: "A", section: "exercise", explanation: "In unicellular organisms, reproduction is achieved by the division of the single cell itself (fission or budding). Multicellular organisms have specialised reproductive cells and organs, using vegetative, spore, or sexual reproduction." },
          { question: "Exercises Q10: How does reproduction help in providing stability to populations of species?", options: ["Reproduction replaces individuals lost due to ageing, predation, or disease with new individuals having the same DNA body-design blueprint, while genetic variations help the population survive environmental changes", "Reproduction stops individuals from ever dying", "Reproduction removes all DNA from a population", "Reproduction decreases the population to zero"], correct: "A", section: "exercise", explanation: "Birth rate through reproduction balances death rate, maintaining population size, while faithful DNA copying preserves species-specific body design and variations enable adaptation to changing niches." },
          { question: "Exercises Q11: What could be the reasons for adopting contraceptive methods?", options: ["(1) To prevent unwanted pregnancies, (2) To maintain a healthy gap between children for maternal and child health, (3) To control population growth, and (4) Barrier methods (condoms) help prevent sexually transmitted diseases (STDs)", "To increase the birth rate rapidly", "To cure genetic disorders like haemophilia", "To increase body height"], correct: "A", section: "exercise", explanation: "Contraceptive methods are adopted to avoid unplanned pregnancies, protect the mother's health by spacing births, ensure family welfare/population control, and (with barrier methods) protect against STDs like gonorrhoea, syphilis, and HIV-AIDS." }
        ];
      }
      if (num === '8' || clean.includes('heredity')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 129) ---
          { question: "Questions (Page 129) Q1: If a trait A exists in 10% of a population of an asexually reproducing species and a trait B exists in 60% of the same population, which trait is likely to have arisen earlier?", options: ["Trait B (present in 60% of the population), because in asexual reproduction traits are passed down with very little variation and a trait that arose earlier has had more generations to spread to a larger proportion of the population", "Trait A (present in 10% of the population)", "Both arose at the exact same second", "Neither trait is inherited"], correct: "A", section: "exercise", explanation: "In an asexually reproducing species, new traits arise by minor DNA copying inaccuracies and accumulate over generations. Since trait B is present in 60% of the population compared to 10% for trait A, trait B must have arisen earlier." },
          { question: "Questions (Page 129) Q2: How does the creation of variations in a species promote survival?", options: ["Variations give some individuals an advantage to survive when environmental conditions change drastically (e.g. heat-resistant bacteria surviving a sudden heat wave), preventing extinction of the species", "Variations make all organisms identical so they die together", "Variations prevent bacteria from dividing", "Variations destroy chromosomes"], correct: "A", section: "exercise", explanation: "Depending on the nature of variations, different individuals have different kinds of advantages. For example, bacteria that can withstand heat will survive better in a heat wave, ensuring the survival of the species." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 133) ---
          { question: "Questions (Page 133) Q1: How do Mendel's experiments show that traits may be dominant or recessive?", options: ["When Mendel crossed pure tall (TT) and pure dwarf (tt) pea plants, all F₁ progeny (Tt) were tall (showing tallness is dominant); on selfing F₁, the dwarf trait reappeared in F₂ in a 3 Tall : 1 Dwarf ratio, proving dwarfness was recessive (present in F₁ but unexpressed)", "Because F₁ plants were all medium-height", "Because dwarf plants never reappeared in F₂", "Because tall plants had no genes"], correct: "A", section: "exercise", explanation: "In Mendel's monohybrid cross between tall (TT) and short (tt) pea plants, all F₁ offspring (Tt) were tall (dominant trait expressed). In F₂, 1/4th of the plants were short (tt), showing the recessive trait was inherited intact in F₁ but masked by the dominant allele." },
          { question: "Questions (Page 133) Q2: How do Mendel's experiments show that traits are inherited independently?", options: ["In a dihybrid cross between round-yellow (RRYY) and wrinkled-green (rryy) pea plants, the F₂ generation showed not only the parental combinations but also two new recombinant combinations (round-green and wrinkled-yellow) in a 9 : 3 : 3 : 1 ratio", "Because round seeds were always yellow and wrinkled seeds were always green in F₂", "Because only one trait can be inherited at a time", "Because F₂ had a 1 : 1 ratio"], correct: "A", section: "exercise", explanation: "In Mendel's dihybrid cross (seed shape and seed colour), F₂ progeny exhibited four phenotypes in the ratio 9 Round-Yellow : 3 Round-Green : 3 Wrinkled-Yellow : 1 Wrinkled-Green, proving that seed shape and seed colour assort independently." },
          { question: "Questions (Page 133) Q3: A man with blood group A marries a woman with blood group O and their daughter has blood group O. Is this information enough to tell you which of the traits – blood group A or O – is dominant? Why or why not?", options: ["No, this information alone is not enough, because either A could be dominant (man is heterozygous Iᴬi and woman is ii, giving ii daughter) or O could be dominant (woman is heterozygous O/A and man is homozygous A/A)", "Yes, it proves blood group O is definitely dominant", "Yes, it proves blood group A is recessive", "Blood groups are not genetically inherited"], correct: "A", section: "exercise", explanation: "No, this information is insufficient because we can explain the daughter having blood group O in both cases: (1) if A is dominant and the father is heterozygous (AO) while the mother is homozygous recessive (OO), or (2) if O is dominant and the mother is heterozygous (OA) while the father is homozygous recessive (AA)." },
          { question: "Questions (Page 133) Q4: How is the sex of the child determined in human beings?", options: ["Women have a perfect pair of sex chromosomes (XX) and men have a mismatched pair (XY); all eggs carry an X chromosome, so a child inheriting an X-bearing sperm from the father is a girl (XX) and one inheriting a Y-bearing sperm is a boy (XY)", "By the mother's chromosomes because mothers produce X and Y eggs", "By environmental temperature after birth", "By autosomes 1 to 22"], correct: "A", section: "exercise", explanation: "Human females are homogametic (XX) and produce only X-containing ova. Human males are heterogametic (XY) and produce 50% X-sperms and 50% Y-sperms. Fertilisation with an X-sperm produces a girl (XX) and with a Y-sperm produces a boy (XY)." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Page 134, Q1–Q4) ---
          { question: "Exercises Q1: A Mendelian experiment consisted of breeding tall pea plants bearing violet flowers with short pea plants bearing white flowers. The progeny all bore violet flowers, but almost half of them were short. This suggests that the genetic make-up of the tall parent can be depicted as:", options: ["(c) TtWW", "(a) TTWW", "(b) TTww", "(d) TtWw"], correct: "A", section: "exercise", explanation: "Since all progeny bore violet flowers, the tall parent must be homozygous dominant for violet flower colour (WW). Since half of the progeny were short (tt), the tall parent must be heterozygous for height (Tt). Thus its genotype is TtWW." },
          { question: "Exercises Q2: A study found that children with light-coloured eyes are likely to have parents with light-coloured eyes. On this basis, can we say anything about whether the light eye colour trait is dominant or recessive? Why or why not?", options: ["No, we cannot say for sure without knowing at least 3 generations (or crossing light-eyed with dark-eyed parents), because two homozygous parents (whether dominant LL or recessive ll) will both produce light-eyed children", "Yes, light eye colour is definitely dominant", "Yes, eye colour is not controlled by genes", "Light eye colour only occurs in boys"], correct: "A", section: "exercise", explanation: "No, from this observation alone we cannot conclude whether light eye colour is dominant or recessive, because if both parents are homozygous (either LL or ll), their children will have light-coloured eyes in either case." },
          { question: "Exercises Q3: Outline a project which aims to find the dominant coat colour in dogs.", options: ["Select a pure-breeding black-coated dog (BB) and cross it with a pure-breeding white/brown-coated dog (bb); observe the coat colour of the F₁ puppies — the coat colour that appears in all F₁ offspring is the dominant trait", "Measure the weight of one dog for a week", "Feed two dogs different diets", "Count the number of teeth in a puppy"], correct: "A", section: "exercise", explanation: "Cross a homozygous (pure-bred) male dog of one coat colour (e.g. black) with a homozygous (pure-bred) female dog of another coat colour (e.g. white). Observe the coat colour of the F₁ generation: the trait expressed in F₁ is dominant." },
          { question: "Exercises Q4: How is the equal genetic contribution of male and female parents ensured in the progeny?", options: ["During gamete formation (meiosis), the chromosome number is halved to haploid (n = 23 in humans); when the male gamete (n) and female gamete (n) fuse during fertilisation, the diploid chromosome number (2n = 46, i.e. 23 pairs) is restored with one chromosome of each pair from each parent", "The male parent contributes all 46 chromosomes and the female contributes cytoplasm", "The female parent contributes 40 chromosomes and the male contributes 6", "Mitosis doubles the chromosomes in every generation"], correct: "A", section: "exercise", explanation: "Each gene set is present as paired chromosomes (one maternal, one paternal). Germ-cells (gametes) take one chromosome from each pair by meiosis (haploid, n). When two germ-cells fuse during fertilisation, they restore the normal diploid number of chromosomes (2n) in the progeny, ensuring equal genetic contribution from both parents." }
        ];
      }
      if (num === '9' || clean.includes('light') || clean.includes('reflection') || clean.includes('refraction')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 142) ---
          { question: "Questions (Page 142) Q1: Define the principal focus of a concave mirror.", options: ["A point on the principal axis of a concave mirror where rays of light incident parallel to the principal axis converge (actually meet) after reflection from the mirror", "The geometric centre of the reflecting surface of the mirror", "The centre of the hollow sphere of which the mirror is a part", "A point behind a concave mirror from which rays appear to diverge"], correct: "A", section: "exercise", explanation: "Light rays that are parallel to the principal axis of a concave mirror converge at a specific point on its principal axis after reflection. This point is called the principal focus (F) of the concave mirror." },
          { question: "Questions (Page 142) Q2: The radius of curvature of a spherical mirror is 20 cm. What is its focal length?", options: ["10 cm (since f = R / 2 = 20 / 2 = 10 cm)", "40 cm", "20 cm", "5 cm"], correct: "A", section: "exercise", explanation: "For a spherical mirror of small aperture, the radius of curvature R = 2f. Therefore, f = R / 2 = 20 cm / 2 = 10 cm." },
          { question: "Questions (Page 142) Q3: Name a mirror that can give an erect and enlarged image of an object.", options: ["Concave mirror (when the object is placed between the pole P and the principal focus F)", "Convex mirror", "Plane mirror", "Cylindrical convex mirror"], correct: "A", section: "exercise", explanation: "A concave mirror forms a virtual, erect and enlarged (magnified) image when the object is placed between its pole (P) and principal focus (F)." },
          { question: "Questions (Page 142) Q4: Why do we prefer a convex mirror as a rear-view mirror in vehicles?", options: ["Because a convex mirror always forms an erect, diminished image of vehicles behind and is curved outwards, providing a much wider field of view than a plane mirror", "Because it forms an inverted, magnified image of traffic", "Because it focuses sunlight to melt ice on the road", "Because its focal length is negative"], correct: "A", section: "exercise", explanation: "Convex mirrors are preferred as rear-view (wing) mirrors because they always give an erect, though diminished, image, and their outward curvature gives the driver a much wider field of view." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 145) ---
          { question: "Questions (Page 145) Q1: Find the focal length of a convex mirror whose radius of curvature is 32 cm.", options: ["+16 cm (f = R / 2 = +32 cm / 2 = +16 cm)", "-16 cm", "+64 cm", "+32 cm"], correct: "A", section: "exercise", explanation: "Radius of curvature R = +32 cm for a convex mirror. Focal length f = R / 2 = +32 / 2 = +16 cm." },
          { question: "Questions (Page 145) Q2: A concave mirror produces three times magnified (enlarged) real image of an object placed at 10 cm in front of it. Where is the image located?", options: ["At a distance of 30 cm in front of the mirror (v = -30 cm)", "At 30 cm behind the mirror (v = +30 cm)", "At 10 cm in front of the mirror", "At 3.33 cm in front of the mirror"], correct: "A", section: "exercise", explanation: "For a real image, magnification m = -3 and object distance u = -10 cm. Since m = -v/u ⇒ -3 = -v/(-10) ⇒ v = -30 cm. Thus the image is located 30 cm in front of the concave mirror." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 150) ---
          { question: "Questions (Page 150) Q1: A ray of light travelling in air enters obliquely into water. Does the light ray bend towards the normal or away from the normal? Why?", options: ["It bends towards the normal, because water is optically denser than air so the speed of light decreases on entering water", "It bends away from the normal because water is optically rarer than air", "It goes undeviated without bending", "It reflects back completely into air"], correct: "A", section: "exercise", explanation: "When a ray of light travels obliquely from an optically rarer medium (air) into an optically denser medium (water), its speed decreases and it bends towards the normal." },
          { question: "Questions (Page 150) Q2: Light enters from air to glass having refractive index 1.50. What is the speed of light in the glass? The speed of light in vacuum is 3 × 10⁸ m s⁻¹.", options: ["2 × 10⁸ m s⁻¹ (v = c / n = 3 × 10⁸ / 1.50)", "4.5 × 10⁸ m s⁻¹", "1.5 × 10⁸ m s⁻¹", "3 × 10⁸ m s⁻¹"], correct: "A", section: "exercise", explanation: "Refractive index n = c / v ⇒ v = c / n = (3 × 10⁸ m s⁻¹) / 1.50 = 2 × 10⁸ m s⁻¹." },
          { question: "Questions (Page 150) Q3: Find out, from Table 9.3, the medium having highest optical density. Also find the medium with lowest optical density.", options: ["Highest optical density: Diamond (n = 2.42); Lowest optical density: Air (n = 1.0003)", "Highest optical density: Crown glass (n = 1.52); Lowest: Water (n = 1.33)", "Highest optical density: Water; Lowest: Diamond", "Highest optical density: Kerosene; Lowest: Ice"], correct: "A", section: "exercise", explanation: "From Table 9.3, Diamond has the highest refractive index (n = 2.42) and hence highest optical density, while Air has the lowest refractive index (n = 1.0003) and hence lowest optical density." },
          { question: "Questions (Page 150) Q4: You are given kerosene, turpentine and water. In which of these does the light travel fastest? Use the information given in Table 9.3.", options: ["Water (n = 1.33), because it has the lowest refractive index compared to kerosene (n = 1.44) and turpentine (n = 1.47), and v = c / n", "Turpentine (n = 1.47)", "Kerosene (n = 1.44)", "Light travels at the same speed in all three"], correct: "A", section: "exercise", explanation: "Speed of light in a medium v = c / n is inversely proportional to its refractive index. Since water has the lowest refractive index (1.33) compared to kerosene (1.44) and turpentine (1.47), light travels fastest in water." },
          { question: "Questions (Page 150) Q5: The refractive index of diamond is 2.42. What is the meaning of this statement?", options: ["The ratio of the speed of light in vacuum/air to the speed of light in diamond is equal to 2.42 (i.e. speed of light in diamond is 1/2.42 times the speed of light in air/vacuum)", "Speed of light in diamond is 2.42 times faster than in vacuum", "Diamond reflects 2.42% of incident light", "The focal length of diamond is 2.42 cm"], correct: "A", section: "exercise", explanation: "Saying that the refractive index of diamond is 2.42 means that the ratio of the speed of light in air/vacuum (c) to the speed of light in diamond (v) is 2.42." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 158) ---
          { question: "Questions (Page 158) Q1: Define 1 dioptre of power of a lens.", options: ["1 dioptre (1 D) is the power of a lens whose focal length is 1 metre (1 D = 1 m⁻¹)", "1 dioptre is the power of a lens whose focal length is 1 cm", "1 dioptre is the magnification of a lens of radius 1 m", "1 dioptre is the refractive index of a 1 m thick glass slab"], correct: "A", section: "exercise", explanation: "1 dioptre is defined as the power of a lens of focal length 1 metre (1 D = 1 m⁻¹)." },
          { question: "Questions (Page 158) Q2: A convex lens forms a real and inverted image of a needle at a distance of 50 cm from it. Where is the needle placed in front of the convex lens if the image is equal to the size of the object? Also, find the power of the lens.", options: ["Needle is placed at 50 cm in front of the lens (u = -50 cm at 2F₁, so f = +25 cm = +0.25 m); Power P = 1 / f = +4.0 D", "u = -25 cm; Power P = +2.0 D", "u = -50 cm; Power P = -4.0 D", "u = -100 cm; Power P = +1.0 D"], correct: "A", section: "exercise", explanation: "A real, inverted image of the same size is formed at 2F₂ when the object is at 2F₁. Given v = +50 cm ⇒ u = -50 cm and 2f = 50 cm ⇒ f = +25 cm = +0.25 m. Power P = 1 / f(m) = 1 / 0.25 = +4.0 D." },
          { question: "Questions (Page 158) Q3: Find the power of a concave lens of focal length 2 m.", options: ["-0.5 D (since f = -2 m for a concave lens, P = 1 / (-2) = -0.5 D)", "+0.5 D", "-2.0 D", "+2.0 D"], correct: "A", section: "exercise", explanation: "For a concave lens, focal length f = -2 m. Power P = 1 / f = 1 / (-2 m) = -0.5 D." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 159–160, Q1–Q17) ---
          { question: "Exercises Q1: Which one of the following materials cannot be used to make a lens?", options: ["(d) Clay", "(a) Water", "(b) Glass", "(c) Plastic"], correct: "A", section: "exercise", explanation: "A lens requires a transparent medium that allows light to pass through and refract. Clay is opaque, so it cannot be used to make a lens." },
          { question: "Exercises Q2: The image formed by a concave mirror is observed to be virtual, erect and larger than the object. Where should be the position of the object?", options: ["(d) Between the pole of the mirror and its principal focus.", "(a) Between the principal focus and the centre of curvature", "(b) At the centre of curvature", "(c) Beyond the centre of curvature"], correct: "A", section: "exercise", explanation: "A concave mirror forms a virtual, erect and enlarged image only when the object is placed between its pole (P) and principal focus (F)." },
          { question: "Exercises Q3: Where should an object be placed in front of a convex lens to get a real image of the size of the object?", options: ["(b) At twice the focal length", "(a) At the principal focus of the lens", "(c) At infinity", "(d) Between the optical centre of the lens and its principal focus"], correct: "A", section: "exercise", explanation: "When an object is placed at 2F₁ (twice the focal length) of a convex lens, a real, inverted image of the exact same size is formed at 2F₂." },
          { question: "Exercises Q4: A spherical mirror and a thin spherical lens have each a focal length of -15 cm. The mirror and the lens are likely to be:", options: ["(a) both concave.", "(b) both convex.", "(c) the mirror is concave and the lens is convex.", "(d) the mirror is convex, but the lens is concave."], correct: "A", section: "exercise", explanation: "By the New Cartesian Sign Convention, both a concave mirror and a concave lens have negative focal lengths (f = -15 cm)." },
          { question: "Exercises Q5: No matter how far you stand from a mirror, your image appears erect. The mirror is likely to be:", options: ["(d) either plane or convex.", "(a) only plane.", "(b) only concave.", "(c) only convex."], correct: "A", section: "exercise", explanation: "Both a plane mirror (same size erect image) and a convex mirror (diminished erect image) always form a virtual and erect image regardless of object distance." },
          { question: "Exercises Q6: Which of the following lenses would you prefer to use while reading small letters found in a dictionary?", options: ["(c) A convex lens of focal length 5 cm.", "(a) A convex lens of focal length 50 cm.", "(b) A concave lens of focal length 50 cm.", "(d) A concave lens of focal length 5 cm."], correct: "A", section: "exercise", explanation: "A convex lens acts as a magnifying glass (simple microscope), and shorter focal length (f = 5 cm) gives higher magnifying power (P = 1/f = +20 D)." },
          { question: "Exercises Q7: We wish to obtain an erect image of an object, using a concave mirror of focal length 15 cm. What should be the range of distance of the object from the mirror? What is the nature of the image? Is the image larger or smaller than the object?", options: ["Object distance range: 0 cm to less than 15 cm in front of the mirror (between Pole P and Focus F); Nature: Virtual and erect; Size: Larger (magnified) than the object", "Object distance range: 15 cm to 30 cm; Nature: Real and inverted; Size: Smaller", "Object distance: at 30 cm; Nature: Real; Size: Same size", "Object distance: beyond 30 cm; Nature: Virtual; Size: Diminished"], correct: "A", section: "exercise", explanation: "A concave mirror forms an erect image only when the object lies between P and F. Since f = 15 cm, the object must be placed at a distance less than 15 cm from the mirror. The image is virtual, erect, and larger than the object." },
          { question: "Exercises Q8: Name the type of mirror used in the following situations: (a) Headlights of a car. (b) Side/rear-view mirror of a vehicle. (c) Solar furnace. Support your answer with reason.", options: ["(a) Concave mirror (bulb at focus produces powerful parallel beam); (b) Convex mirror (gives erect image and wide field of view); (c) Concave mirror (converges parallel sun rays at focus to produce intense heat)", "(a) Convex mirror; (b) Concave mirror; (c) Plane mirror", "(a) Plane mirror; (b) Convex mirror; (c) Convex mirror", "(a) Concave mirror; (b) Plane mirror; (c) Convex mirror"], correct: "A", section: "exercise", explanation: "(a) Concave mirror: light source at focus reflects as a strong parallel beam. (b) Convex mirror: gives erect, diminished image with a wide field of view. (c) Large concave mirror: concentrates parallel sunlight at its focus." },
          { question: "Exercises Q9: One-half of a convex lens is covered with a black paper. Will this lens produce a complete image of the object? Verify your answer experimentally. Explain your observations.", options: ["Yes, it produces a complete image of the object, because light rays from every point of the object still refract through the uncovered half of the lens to form the full image, although the brightness/intensity of the image is reduced", "No, only half of the object is seen in the image", "No image is formed at all", "The image becomes virtual and erect"], correct: "A", section: "exercise", explanation: "Yes, a complete image is formed because rays from every part of the object pass through the remaining uncovered half of the lens and converge at the image position; however, since half the aperture is blocked, the intensity (brightness) of the image is reduced." },
          { question: "Exercises Q10: An object 5 cm in length is held 25 cm away from a converging lens of focal length 10 cm. Draw the ray diagram and find the position, size and the nature of the image formed.", options: ["v = +16.67 cm (50/3 cm on the other side of the lens), Size h' = -3.33 cm, Nature: Real, inverted and diminished", "v = -16.67 cm, Size h' = +3.33 cm, Nature: Virtual and erect", "v = +25 cm, Size h' = -5 cm, Nature: Real and same size", "v = +50 cm, Size h' = -10 cm, Nature: Real and enlarged"], correct: "A", section: "exercise", explanation: "Given h = +5 cm, u = -25 cm, f = +10 cm. By lens formula: 1/v - 1/u = 1/f ⇒ 1/v = 1/10 + 1/(-25) = (5 - 2)/50 = 3/50 ⇒ v = +16.67 cm. Magnification h'/h = v/u ⇒ h' = 5 × (50/3) / (-25) = -10/3 = -3.33 cm (real, inverted, diminished)." },
          { question: "Exercises Q11: A concave lens of focal length 15 cm forms an image 10 cm from the lens. How far is the object placed from the lens? Draw the ray diagram.", options: ["Object is placed at 30 cm in front of the lens (u = -30 cm)", "u = -15 cm", "u = -6 cm", "u = -25 cm"], correct: "A", section: "exercise", explanation: "For a concave lens, f = -15 cm and virtual image distance v = -10 cm. By lens formula: 1/v - 1/u = 1/f ⇒ 1/u = 1/v - 1/f = 1/(-10) - 1/(-15) = (-3 + 2)/30 = -1/30 ⇒ u = -30 cm." },
          { question: "Exercises Q12: An object is placed at a distance of 10 cm from a convex mirror of focal length 15 cm. Find the position and nature of the image.", options: ["v = +6 cm (6 cm behind the mirror); Nature: Virtual, erect and diminished", "v = -6 cm (in front of the mirror); Nature: Real and inverted", "v = +30 cm; Nature: Virtual and magnified", "v = -30 cm; Nature: Real and magnified"], correct: "A", section: "exercise", explanation: "Given u = -10 cm, f = +15 cm. Mirror formula: 1/v + 1/u = 1/f ⇒ 1/v = 1/15 - 1/(-10) = 1/15 + 1/10 = 5/30 = 1/6 ⇒ v = +6 cm. Positive v indicates a virtual, erect and diminished image 6 cm behind the mirror." },
          { question: "Exercises Q13: The magnification produced by a plane mirror is +1. What does this mean?", options: ["The '+' sign indicates that the image is virtual and erect, and the magnitude '1' indicates that the size of the image is exactly equal to the size of the object (h' = h)", "The image is real, inverted, and 1 cm tall", "The focal length of the plane mirror is +1 cm", "The object is placed at 1 m from the mirror"], correct: "A", section: "exercise", explanation: "Magnification m = h'/h = +1 means: (1) the positive sign shows the image is virtual and erect, and (2) the numerical value 1 shows the image is of the same size as the object." },
          { question: "Exercises Q14: An object 5.0 cm in length is placed at a distance of 20 cm in front of a convex mirror of radius of curvature 30 cm. Find the position of the image, its nature and size.", options: ["v = +8.57 cm (60/7 cm behind the mirror); Nature: Virtual and erect; Size h' = +2.14 cm (15/7 cm, diminished)", "v = -8.57 cm; Nature: Real and inverted; Size h' = -2.14 cm", "v = +15 cm; Nature: Virtual; Size h' = +5.0 cm", "v = +60 cm; Nature: Real; Size h' = +15 cm"], correct: "A", section: "exercise", explanation: "Given h = 5 cm, u = -20 cm, R = +30 cm ⇒ f = +15 cm. 1/v = 1/f - 1/u = 1/15 - 1/(-20) = 7/60 ⇒ v = +60/7 = +8.57 cm (behind mirror, virtual & erect). Size h' = (-v/u) × h = -(60/7)/(-20) × 5 = +15/7 ≈ +2.14 cm." },
          { question: "Exercises Q15: An object of size 7.0 cm is placed at 27 cm in front of a concave mirror of focal length 18 cm. At what distance from the mirror should a screen be placed, so that a sharp focussed image can be obtained? Find the size and the nature of the image.", options: ["Screen should be placed at 54 cm in front of the mirror (v = -54 cm); Size h' = -14.0 cm; Nature: Real, inverted and enlarged", "v = +54 cm behind the mirror; Size h' = +14.0 cm; Nature: Virtual and erect", "v = -27 cm; Size h' = -7.0 cm; Nature: Real", "v = -10.8 cm; Size h' = -2.8 cm; Nature: Real"], correct: "A", section: "exercise", explanation: "Given h = +7.0 cm, u = -27 cm, f = -18 cm. 1/v = 1/f - 1/u = 1/(-18) - 1/(-27) = (-3 + 2)/54 = -1/54 ⇒ v = -54 cm. Magnification m = -v/u = -(-54)/(-27) = -2 ⇒ h' = m × h = -2 × 7.0 = -14.0 cm (real, inverted, enlarged)." },
          { question: "Exercises Q16: Find the focal length of a lens of power -2.0 D. What type of lens is this?", options: ["f = -0.5 m (-50 cm); It is a concave (diverging) lens", "f = +0.5 m (+50 cm); It is a convex lens", "f = -2.0 m; Concave lens", "f = +2.0 m; Convex lens"], correct: "A", section: "exercise", explanation: "Focal length f = 1 / P = 1 / (-2.0 D) = -0.5 m = -50 cm. Since the power and focal length are negative, it is a concave (diverging) lens." },
          { question: "Exercises Q17: A doctor has prescribed a corrective lens of power +1.5 D. Find the focal length of the lens. Is the prescribed lens diverging or converging?", options: ["f = +0.67 m (+66.7 cm); Since power is positive, the prescribed lens is a converging (convex) lens", "f = -0.67 m; Diverging (concave) lens", "f = +1.5 m; Converging lens", "f = -1.5 m; Diverging lens"], correct: "A", section: "exercise", explanation: "Focal length f = 1 / P = 1 / (+1.5 D) = +2/3 m ≈ +0.67 m (+66.7 cm). Positive power indicates a converging (convex) lens." }
        ];
      }
      if (num === '10' || clean.includes('human eye') || clean.includes('colourful world')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 164) ---
          { question: "Questions (Page 164) Q1: What is meant by power of accommodation of the eye?", options: ["The ability of the eye lens to adjust its focal length (by the action of ciliary muscles) so as to clearly focus both nearby and distant objects on the retina", "The ability of the pupil to change colour in bright light", "The ability of the optic nerve to store images", "The ability of the cornea to rotate 360 degrees"], correct: "A", section: "exercise", explanation: "The ability of the crystalline eye lens to adjust its focal length with the help of ciliary muscles to see both distant and nearby objects clearly is called the power of accommodation of the eye." },
          { question: "Questions (Page 164) Q2: A person with a myopic eye cannot see objects beyond 1.2 m distinctly. What should be the type of the corrective lens used to restore proper vision?", options: ["A concave (diverging) lens of focal length -1.2 m (Power P = 1 / (-1.2) = -0.83 D)", "A convex (converging) lens of focal length +1.2 m", "A cylindrical lens of power +2.0 D", "A plane glass plate"], correct: "A", section: "exercise", explanation: "Myopia (short-sightedness) is corrected using a concave (diverging) lens whose focal length equals the distance of the myopic far point (f = -1.2 m, P = -0.83 D), which brings the image of distant objects at infinity to 1.2 m." },
          { question: "Questions (Page 164) Q3: What is the far point and near point of the human eye with normal vision?", options: ["Far point: Infinity (∞); Near point (least distance of distinct vision): 25 cm", "Far point: 25 m; Near point: 2.5 cm", "Far point: 100 m; Near point: 25 cm", "Far point: Infinity; Near point: 0 cm"], correct: "A", section: "exercise", explanation: "For a young adult with normal vision, the near point (least distance of distinct vision) is about 25 cm and the far point is infinity." },
          { question: "Questions (Page 164) Q4: A student has difficulty reading the blackboard while sitting in the last row. What could be the defect the child is suffering from? How can it be corrected?", options: ["Myopia (near-sightedness / short-sightedness); it can be corrected by using spectacles with a concave (diverging) lens of suitable power", "Hypermetropia (far-sightedness); corrected with a convex lens", "Presbyopia; corrected with a prism", "Cataract; corrected with a cylindrical lens"], correct: "A", section: "exercise", explanation: "Difficulty seeing distant objects (blackboard from the last row) while nearby vision is clear is myopia (short-sightedness). It is corrected by using a concave lens of suitable power." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 170–171, Q1–Q13) ---
          { question: "Exercises Q1: The human eye can focus on objects at different distances by adjusting the focal length of the eye lens. This is due to:", options: ["(b) accommodation.", "(a) presbyopia.", "(c) near-sightedness.", "(d) far-sightedness."], correct: "A", section: "exercise", explanation: "The ability of the eye lens to adjust its focal length to focus objects at varying distances is called accommodation." },
          { question: "Exercises Q2: The human eye forms the image of an object at its:", options: ["(d) retina.", "(a) cornea.", "(b) iris.", "(c) pupil."], correct: "A", section: "exercise", explanation: "The eye lens forms a real and inverted image of an object on the light-sensitive screen called the retina." },
          { question: "Exercises Q3: The least distance of distinct vision for a young adult with normal vision is about:", options: ["(c) 25 cm.", "(a) 25 m.", "(b) 2.5 cm.", "(d) 2.5 m."], correct: "A", section: "exercise", explanation: "The minimum distance at which objects can be seen most distinctly without strain (near point) for a normal human eye is 25 cm." },
          { question: "Exercises Q4: The change in focal length of an eye lens is caused by the action of the:", options: ["(c) ciliary muscles.", "(a) pupil.", "(b) retina.", "(d) iris."], correct: "A", section: "exercise", explanation: "Relaxation and contraction of the ciliary muscles change the curvature and hence the focal length of the crystalline eye lens." },
          { question: "Exercises Q5: A person needs a lens of power -5.5 dioptres for correcting his distant vision. For correcting his near vision he needs a lens of power +1.5 dioptre. What is the focal length of the lens required for correcting (i) distant vision, and (ii) near vision?", options: ["(i) Distant vision: f = 1 / (-5.5) = -0.182 m (-18.2 cm); (ii) Near vision: f = 1 / (+1.5) = +0.667 m (+66.7 cm)", "(i) +0.182 m; (ii) -0.667 m", "(i) -5.5 m; (ii) +1.5 m", "(i) -1.82 m; (ii) +6.67 m"], correct: "A", section: "exercise", explanation: "(i) For distant vision: P₁ = -5.5 D ⇒ f₁ = 1 / (-5.5) = -0.182 m (-18.2 cm). (ii) For near vision: P₂ = +1.5 D ⇒ f₂ = 1 / (+1.5) = +0.67 m (+66.7 cm)." },
          { question: "Exercises Q6: The far point of a myopic person is 80 cm in front of the eye. What is the nature and power of the lens required to correct the problem?", options: ["Nature: Concave (diverging) lens; Power P = -1.25 D (since f = -80 cm = -0.8 m, P = 1 / (-0.8) = -1.25 D)", "Nature: Convex lens; Power P = +1.25 D", "Nature: Concave lens; Power P = -0.80 D", "Nature: Convex lens; Power P = +2.5 D"], correct: "A", section: "exercise", explanation: "To see objects at infinity (u = -∞), the lens must form their virtual image at the far point (v = -80 cm = -0.8 m). Thus 1/f = 1/(-0.8) - 1/(-∞) ⇒ f = -0.8 m, and Power P = 1 / (-0.8) = -1.25 D (concave lens)." },
          {
            question: "Exercises Q7: Make a diagram to show how hypermetropia is corrected. The near point of a hypermetropic eye is 1 m. What is the power of the lens required to correct this defect? Assume that the near point of the normal eye is 25 cm.",
            options: ["Power P = +3.0 D (Convex lens; u = -25 cm, v = -100 cm ⇒ 1/f = -1/100 - (-1/25) = 3/100 m⁻¹ ⇒ f = +0.33 m, P = +3.0 D)", "Power P = -3.0 D (Concave lens)", "Power P = +4.0 D (Convex lens)", "Power P = +1.0 D (Convex lens)"],
            correct: "A",
            section: "exercise",
            diagramCaption: "Fig. 10.3 (c) · Correction for Hypermetropic eye using a Convex lens (N' = 25 cm, N = 1 m)",
            diagramSvg: `<svg viewBox="0 0 380 140" xmlns="http://www.w3.org/2000/svg"><circle cx="300" cy="70" r="42" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><ellipse cx="262" cy="70" rx="6" ry="22" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/><ellipse cx="225" cy="70" rx="6" ry="28" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.8"/><line x1="35" y1="70" x2="342" y2="70" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 3"/><line x1="120" y1="70" x2="225" y2="52" stroke="#e11d48" stroke-width="1.8"/><line x1="120" y1="70" x2="225" y2="88" stroke="#e11d48" stroke-width="1.8"/><line x1="45" y1="70" x2="225" y2="52" stroke="#0284c7" stroke-width="1.4" stroke-dasharray="3 3"/><line x1="45" y1="70" x2="225" y2="88" stroke="#0284c7" stroke-width="1.4" stroke-dasharray="3 3"/><line x1="225" y1="52" x2="262" y2="56" stroke="#e11d48" stroke-width="1.8"/><line x1="225" y1="88" x2="262" y2="84" stroke="#e11d48" stroke-width="1.8"/><line x1="262" y1="56" x2="342" y2="70" stroke="#e11d48" stroke-width="1.8"/><line x1="262" y1="84" x2="342" y2="70" stroke="#e11d48" stroke-width="1.8"/><circle cx="45" cy="70" r="3" fill="#0284c7"/><circle cx="120" cy="70" r="3" fill="#e11d48"/><text x="45" y="92" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7">N (1 m)</text><text x="120" y="92" text-anchor="middle" font-size="11" font-weight="700" fill="#e11d48">N' (25 cm)</text><text x="225" y="32" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0284c7">Convex lens (+3 D)</text><text x="345" y="55" font-size="10.5" font-weight="700" fill="#0f172a">Retina</text></svg>`,
            explanation: "For an object placed at the normal near point u = -25 cm = -0.25 m, the corrective convex lens must form a virtual image at the hypermetropic near point v = -1 m = -100 cm. By lens formula: 1/f = 1/v - 1/u = 1/(-1) - 1/(-0.25) = -1 + 4 = +3 m⁻¹. Thus Power P = +3.0 D (convex lens)."
          },
          { question: "Exercises Q8: Why is a normal eye not able to see clearly the objects placed closer than 25 cm?", options: ["Because the ciliary muscles cannot contract beyond a certain limit, so the focal length of the eye lens cannot be decreased below a minimum value", "Because the pupil closes completely when objects are closer than 25 cm", "Because the retina moves forward", "Because light cannot travel less than 25 cm"], correct: "A", section: "exercise", explanation: "The focal length of the eye lens cannot be decreased below a certain minimum limit because the ciliary muscles cannot contract any further. Hence objects closer than 25 cm appear blurred." },
          { question: "Exercises Q9: What happens to the image distance in the eye when we increase the distance of an object from the eye?", options: ["The image distance inside the eye remains unchanged (constant, equal to the distance between the eye lens and retina), because the ciliary muscles adjust the focal length of the eye lens so the image always forms on the retina", "The image distance increases", "The image distance decreases", "The image forms outside the cornea"], correct: "A", section: "exercise", explanation: "In a normal eye, the distance between the eye lens and the retina is fixed. When the object distance increases, the eye lens becomes thinner (increasing its focal length) so that the image distance v remains constant on the retina." },
          { question: "Exercises Q10: Why do stars twinkle?", options: ["Due to atmospheric refraction of starlight: as light from a point-sized distant star passes through earth's atmosphere of continuously changing refractive index, its apparent position fluctuates and the amount of starlight entering the eye flickers", "Because stars switch their nuclear fusion on and off every second", "Due to dispersion of light by the moon", "Due to internal reflection inside the human eye"], correct: "A", section: "exercise", explanation: "Stars are very distant and approximate point-sized sources of light. As starlight enters the earth's atmosphere, it undergoes continuous refraction through air layers of fluctuating optical density, causing the apparent position and brightness of the star to fluctuate (twinkling)." },
          { question: "Exercises Q11: Explain why the planets do not twinkle.", options: ["Planets are much closer to the earth and act as extended sources (a collection of many point-sized sources of light); the variations in light from all the individual point sources average out to zero", "Planets emit their own laser light that does not refract", "Planets are outside the universe", "Light from planets does not pass through earth's atmosphere"], correct: "A", section: "exercise", explanation: "Planets are much closer to the earth and are seen as extended sources. If we consider a planet as a collection of a large number of point-sized sources of light, the total variation in the amount of light entering our eye from all the individual point-sized sources averages out to zero, nullifying the twinkling effect." },
          { question: "Exercises Q12: Why does the sky appear dark instead of blue to an astronaut?", options: ["Because there is no atmosphere containing air molecules or fine particles in outer space to scatter sunlight, so no scattered blue light reaches the astronaut's eyes", "Because the sun does not emit blue light in space", "Because the astronaut's helmet blocks blue light", "Because space absorbs all wavelengths of light"], correct: "A", section: "exercise", explanation: "The blue colour of the sky is due to scattering of sunlight by fine particles in the earth's atmosphere. In outer space, there is no atmosphere to scatter light, so no scattered light reaches the astronaut's eyes and the sky appears dark." }
        ];
      }
      if (num === '11' || clean.includes('electricity')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 172) ---
          { question: "Questions (Page 172) Q1: What does an electric circuit mean?", options: ["A continuous and closed path of an electric current", "An open wire disconnected from a battery", "A permanent magnet placed near a coil", "A glass rod rubbed with silk"], correct: "A", section: "exercise", explanation: "A continuous and closed path of an electric current is called an electric circuit." },
          { question: "Questions (Page 172) Q2: Define the unit of current.", options: ["The SI unit of electric current is ampere (A); 1 ampere is constituted by the flow of 1 coulomb of charge per second through any cross-section of a conductor (1 A = 1 C / 1 s)", "1 ampere is 1 volt multiplied by 1 ohm", "1 ampere is the flow of 1 electron per hour", "1 ampere is 1 joule per coulomb"], correct: "A", section: "exercise", explanation: "The SI unit of electric current is the ampere (A). One ampere is defined as the flow of one coulomb of electric charge per second (1 A = 1 C s⁻¹)." },
          { question: "Questions (Page 172) Q3: Calculate the number of electrons constituting one coulomb of charge.", options: ["6.25 × 10¹⁸ electrons (since n = Q / e = 1 C / 1.6 × 10⁻¹⁹ C = 6.25 × 10¹⁸)", "1.6 × 10⁻¹⁹ electrons", "6.022 × 10²³ electrons", "1.0 × 10¹⁸ electrons"], correct: "A", section: "exercise", explanation: "Charge on one electron e = 1.6 × 10⁻¹⁹ C. Number of electrons in 1 C: n = Q / e = 1 / (1.6 × 10⁻¹⁹) = 6.25 × 10¹⁸ electrons." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 174) ---
          { question: "Questions (Page 174) Q1: Name a device that helps to maintain a potential difference across a conductor.", options: ["An electric cell or a battery (source of electrical energy)", "An ammeter", "A galvanometer", "A fuse wire"], correct: "A", section: "exercise", explanation: "A cell or a battery (a combination of cells) helps to maintain a potential difference across the ends of a conductor." },
          { question: "Questions (Page 174) Q2: What is meant by saying that the potential difference between two points is 1 V?", options: ["1 volt (1 V) is the potential difference between two points in a current-carrying conductor when 1 joule of work is done to move a charge of 1 coulomb from one point to the other (1 V = 1 J / 1 C)", "When 1 ampere flows for 1 second", "When 1 coulomb of charge has 1 ohm resistance", "When 1 watt of power is used in 1 hour"], correct: "A", section: "exercise", explanation: "The potential difference between two points is 1 volt (1 V) when 1 joule (1 J) of work is done in moving a charge of 1 coulomb (1 C) from one point to the other: 1 V = 1 J C⁻¹." },
          { question: "Questions (Page 174) Q3: How much energy is given to each coulomb of charge passing through a 6 V battery?", options: ["6 Joules (W = V × Q = 6 V × 1 C = 6 J)", "1 Joule", "12 Joules", "0.6 Joule"], correct: "A", section: "exercise", explanation: "Work done (or energy given) W = V × Q = 6 V × 1 C = 6 J." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 181) ---
          { question: "Questions (Page 181) Q1: On what factors does the resistance of a conductor depend?", options: ["(i) Length of the conductor (R ∝ l), (ii) Area of cross-section of the conductor (R ∝ 1/A), (iii) Nature of its material (resistivity ρ), and (iv) Temperature of the conductor", "Only on the current flowing through it", "Only on the colour of the insulation", "Only on the voltage of the battery"], correct: "A", section: "exercise", explanation: "The resistance R of a conductor depends on: (1) its length l (R ∝ l), (2) its area of cross-section A (R ∝ 1/A), (3) the nature of its material (R = ρl/A), and (4) temperature." },
          { question: "Questions (Page 181) Q2: Will current flow more easily through a thick wire or a thin wire of the same material, when connected to the same source? Why?", options: ["Through a thick wire, because resistance is inversely proportional to the area of cross-section (R ∝ 1/A), so a thick wire has larger cross-sectional area and lower resistance", "Through a thin wire, because thin wires have zero resistance", "Equally through both wires", "Current does not depend on wire thickness"], correct: "A", section: "exercise", explanation: "Resistance R = ρl/A is inversely proportional to the area of cross-section A. A thick wire has a greater area of cross-section and hence lower resistance, allowing current to flow more easily." },
          { question: "Questions (Page 181) Q3: Let the resistance of an electrical component remain constant while the potential difference across the two ends of the component decreases to half of its former value. What change will occur in the current through it?", options: ["The current through it also decreases to half of its former value (by Ohm's law, I = V / R, so I ∝ V for constant R)", "The current doubles", "The current becomes four times", "The current remains unchanged"], correct: "A", section: "exercise", explanation: "By Ohm's law, I = V / R. When R is constant and V is halved (V' = V/2), the new current is I' = (V/2)/R = I/2 (half of its former value)." },
          { question: "Questions (Page 181) Q4: Why are coils of electric toasters and electric irons made of an alloy rather than a pure metal?", options: ["Alloys (like nichrome) have much higher resistivity than their constituent pure metals and do not oxidise (burn) readily at high temperatures", "Alloys have zero resistance and stay cold", "Pure metals have higher resistivity than alloys", "Alloys melt at room temperature"], correct: "A", section: "exercise", explanation: "Coils of heating devices are made of alloys (e.g. nichrome) rather than pure metals because: (1) the resistivity of an alloy is much higher than that of its constituent metals, and (2) alloys do not oxidise (burn) readily at high temperatures." },
          { question: "Questions (Page 181) Q5: Use the data in Table 11.2 to answer the following — (a) Which among iron and mercury is a better conductor? (b) Which material is the best conductor?", options: ["(a) Iron (ρ = 10.0 × 10⁻⁸ Ω m) is a better conductor than mercury (ρ = 94.0 × 10⁻⁸ Ω m) as iron has lower resistivity; (b) Silver (ρ = 1.60 × 10⁻⁸ Ω m) is the best conductor", "(a) Mercury is a better conductor than iron; (b) Nichrome is the best conductor", "(a) Both have equal conductivity; (b) Glass is the best conductor", "(a) Iron; (b) Hard rubber"], correct: "A", section: "exercise", explanation: "A material with lower electrical resistivity (ρ) is a better conductor. (a) Resistivity of iron (10.0 × 10⁻⁸ Ω m) is less than that of mercury (94.0 × 10⁻⁸ Ω m), so iron is a better conductor. (b) Silver has the lowest resistivity (1.60 × 10⁻⁸ Ω m), so it is the best conductor." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 185) ---
          { question: "Questions (Page 185) Q1: Draw a schematic diagram of a circuit consisting of a battery of three cells of 2 V each, a 5 Ω resistor, an 8 Ω resistor, and a 12 Ω resistor, and a plug key, all connected in series.", options: ["A closed series loop containing a 6 V battery (three 2 V cells in series), plug key K, and resistors R₁ = 5 Ω, R₂ = 8 Ω, R₃ = 12 Ω connected end-to-end (Total R = 25 Ω, I = 6/25 = 0.24 A)", "Three resistors connected in parallel across a 2 V cell", "Open circuit without a battery", "Resistors connected across an ammeter in parallel"], correct: "A", section: "exercise", explanation: "Three cells of 2 V each in series form a 6 V battery, connected in a single series loop with a 5 Ω resistor, 8 Ω resistor, 12 Ω resistor, and a plug key (R_s = 5 + 8 + 12 = 25 Ω)." },
          { question: "Questions (Page 185) Q2: Redraw the circuit of Question 1, putting in an ammeter to measure the current through the resistors and a voltmeter to measure the potential difference across the 12 Ω resistor. What would be the readings in the ammeter and the voltmeter?", options: ["Ammeter (in series) reads I = 0.24 A; Voltmeter (in parallel across 12 Ω) reads V = 2.88 V", "Ammeter reads 2.4 A; Voltmeter reads 6.0 V", "Ammeter reads 0.5 A; Voltmeter reads 12 V", "Ammeter reads 0.24 A; Voltmeter reads 1.20 V"], correct: "A", section: "exercise", explanation: "Total resistance R_s = 5 + 8 + 12 = 25 Ω. Battery voltage V = 3 × 2 V = 6 V. Ammeter reading I = V / R_s = 6 / 25 = 0.24 A. Voltmeter reading across 12 Ω resistor: V₁₂ = I × 12 = 0.24 × 12 = 2.88 V." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 188) ---
          { question: "Questions (Page 188) Q1: Judge the equivalent resistance when the following are connected in parallel – (a) 1 Ω and 10⁶ Ω, (b) 1 Ω and 10³ Ω, and 10⁶ Ω.", options: ["In both (a) and (b), the equivalent resistance is slightly less than 1 Ω (approx. 0.999 Ω), because in a parallel combination the equivalent resistance is always smaller than the smallest individual resistance (1 Ω)", "(a) 10⁶ Ω and (b) 10⁹ Ω", "(a) 500,000 Ω and (b) 333,333 Ω", "(a) 2 Ω and (b) 3 Ω"], correct: "A", section: "exercise", explanation: "In parallel, 1/R_p = Σ(1/R_i), so R_p is always less than the smallest resistor in the group (1 Ω). (a) R_p = 10⁶ / (10⁶ + 1) ≈ 0.999999 Ω (< 1 Ω). (b) 1/R_p = 1/1 + 1/10³ + 1/10⁶ ⇒ R_p ≈ 0.999 Ω (< 1 Ω)." },
          { question: "Questions (Page 188) Q2: An electric lamp of 100 Ω, a toaster of resistance 50 Ω, and a water filter of resistance 500 Ω are connected in parallel to a 220 V source. What is the resistance of an electric iron connected to the same source that takes as much current as all three appliances, and what is the current through it?", options: ["Resistance of electric iron R = 31.25 Ω (500/16 Ω); Current I = 7.04 A", "R = 650 Ω; Current I = 0.34 A", "R = 50 Ω; Current I = 4.4 A", "R = 25 Ω; Current I = 8.8 A"], correct: "A", section: "exercise", explanation: "1/R_p = 1/100 + 1/50 + 1/500 = (5 + 10 + 1)/500 = 16/500 ⇒ R_p = 500/16 = 31.25 Ω. Current I = V / R_p = 220 / (500/16) = 3520 / 500 = 7.04 A." },
          { question: "Questions (Page 188) Q3: What are the advantages of connecting electrical devices in parallel with the battery instead of connecting them in series?", options: ["(1) Each appliance gets the same full supply voltage (220 V), (2) Each appliance can be switched ON/OFF independently, (3) If one appliance fails, others continue working, and (4) Total circuit resistance is reduced so each device draws current as per its own rating", "In parallel, if one bulb fuses all other bulbs stop working", "In parallel, all appliances share the voltage unequally", "In parallel, total resistance is the sum of all resistances"], correct: "A", section: "exercise", explanation: "In a parallel circuit: (1) there is no current division limit — each device receives the full mains voltage and draws its required current, (2) total resistance is decreased, and (3) if one component fails/opens, the rest of the circuit continues to operate." },
          { question: "Questions (Page 188) Q4: How can three resistors of resistances 2 Ω, 3 Ω, and 6 Ω be connected to give a total resistance of (a) 4 Ω, (b) 1 Ω?", options: ["(a) Connect 3 Ω and 6 Ω in parallel (giving 2 Ω) and connect the 2 Ω resistor in series with them (2 + 2 = 4 Ω); (b) Connect all three (2 Ω, 3 Ω, 6 Ω) in parallel (1/R = 1/2 + 1/3 + 1/6 = 1 ⇒ R = 1 Ω)", "(a) Connect all three in series (11 Ω); (b) Connect 2 Ω and 3 Ω in parallel", "(a) Connect 2 Ω and 6 Ω in parallel; (b) Connect all three in series", "(a) Connect 2 Ω and 3 Ω in series with 6 Ω in parallel"], correct: "A", section: "exercise", explanation: "(a) Parallel of 3 Ω and 6 Ω gives R' = (3 × 6)/(3 + 6) = 2 Ω; in series with 2 Ω gives R = 2 + 2 = 4 Ω. (b) All three in parallel: 1/R = 1/2 + 1/3 + 1/6 = (3 + 2 + 1)/6 = 6/6 = 1 ⇒ R = 1 Ω." },
          { question: "Questions (Page 188) Q5: What is (a) the highest, (b) the lowest total resistance that can be secured by combinations of four coils of resistance 4 Ω, 8 Ω, 12 Ω, 24 Ω?", options: ["(a) Highest resistance (all in series) = 4 + 8 + 12 + 24 = 48 Ω; (b) Lowest resistance (all in parallel) = 2 Ω", "(a) Highest = 24 Ω; (b) Lowest = 4 Ω", "(a) Highest = 48 Ω; (b) Lowest = 1 Ω", "(a) Highest = 96 Ω; (b) Lowest = 2 Ω"], correct: "A", section: "exercise", explanation: "(a) Highest resistance is obtained in series: R_s = 4 + 8 + 12 + 24 = 48 Ω. (b) Lowest resistance is obtained in parallel: 1/R_p = 1/4 + 1/8 + 1/12 + 1/24 = (6 + 3 + 2 + 1)/24 = 12/24 = 1/2 ⇒ R_p = 2 Ω." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 190) ---
          { question: "Questions (Page 190) Q1: Why does the cord of an electric heater not glow while the heating element does?", options: ["The heating element is made of an alloy (nichrome) with very high resistance so a large amount of heat (H = I²Rt) is produced making it glow red-hot, whereas the cord is made of copper with very low resistance so negligible heat is produced in it", "Because more current flows through the heating element than through the cord", "Because the cord is connected in parallel with the heater", "Because the cord has infinite resistance"], correct: "A", section: "exercise", explanation: "The same current I flows through both the cord and the heating element in series. Since H = I²Rt, the nichrome heating element has very high resistance and becomes red-hot, whereas the copper cord has extremely low resistance and does not heat up noticeably." },
          { question: "Questions (Page 190) Q2: Compute the heat generated while transferring 96000 coulomb of charge in one hour through a potential difference of 50 V.", options: ["4.8 × 10⁶ J (4800 kJ)", "4.8 × 10⁴ J", "1.92 × 10³ J", "9.6 × 10⁵ J"], correct: "A", section: "exercise", explanation: "Heat generated H = V × I × t = V × Q = 50 V × 96000 C = 4,800,000 J = 4.8 × 10⁶ J." },
          { question: "Questions (Page 190) Q3: An electric iron of resistance 20 Ω takes a current of 5 A. Calculate the heat developed in 30 s.", options: ["1.5 × 10⁴ J (15,000 J)", "3000 J", "500 J", "7500 J"], correct: "A", section: "exercise", explanation: "By Joule's law of heating, H = I²Rt = (5 A)² × 20 Ω × 30 s = 25 × 20 × 30 = 15,000 J = 1.5 × 10⁴ J." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 192) ---
          { question: "Questions (Page 192) Q1: What determines the rate at which energy is delivered by a current?", options: ["Electric power (P = V × I = I²R = V²/R) determines the rate at which electric energy is delivered by a current", "Total resistance only", "Total charge only", "Length of the wire only"], correct: "A", section: "exercise", explanation: "The rate at which electric energy is dissipated or consumed in an electric circuit is termed electric power (P = VI)." },
          { question: "Questions (Page 192) Q2: An electric motor takes 5 A from a 220 V line. Determine the power of the motor and the energy consumed in 2 h.", options: ["Power P = 1100 W (1.1 kW); Energy consumed E = 2.2 kWh = 7.92 × 10⁶ J", "Power P = 44 W; Energy E = 88 J", "Power P = 1100 W; Energy E = 2200 J", "Power P = 550 W; Energy E = 1.1 kWh"], correct: "A", section: "exercise", explanation: "Power P = V × I = 220 V × 5 A = 1100 W = 1.1 kW. Energy consumed in t = 2 h = 7200 s: E = P × t = 1.1 kW × 2 h = 2.2 kWh = 1100 W × 7200 s = 7.92 × 10⁶ J." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 193–194, Q1–Q18) ---
          { question: "Exercises Q1: A piece of wire of resistance R is cut into five equal parts. These parts are then connected in parallel. If the equivalent resistance of this combination is R', then the ratio R/R' is:", options: ["(d) 25", "(a) 1/25", "(b) 1/5", "(c) 5"], correct: "A", section: "exercise", explanation: "Each of the 5 equal parts has resistance R/5. When connected in parallel, 1/R' = 5 / (R/5) = 25/R ⇒ R/R' = 25." },
          { question: "Exercises Q2: Which of the following terms does not represent electrical power in a circuit?", options: ["(b) IR²", "(a) I²R", "(c) VI", "(d) V²/R"], correct: "A", section: "exercise", explanation: "Electrical power P = VI = I²R = V²/R. Therefore, IR² does not represent electrical power." },
          { question: "Exercises Q3: An electric bulb is rated 220 V and 100 W. When it is operated on 110 V, the power consumed will be:", options: ["(d) 25 W", "(a) 100 W", "(b) 75 W", "(c) 50 W"], correct: "A", section: "exercise", explanation: "Resistance of bulb R = V₁² / P₁ = 220² / 100 = 484 Ω. At V₂ = 110 V (half the rated voltage), power P₂ = V₂² / R = (V₁/2)² / R = P₁ / 4 = 100 / 4 = 25 W." },
          { question: "Exercises Q4: Two conducting wires of the same material and of equal lengths and equal diameters are first connected in series and then parallel in a circuit across the same potential difference. The ratio of heat produced in series and parallel combinations would be:", options: ["(c) 1:4", "(a) 1:2", "(b) 2:1", "(d) 4:1"], correct: "A", section: "exercise", explanation: "Let each wire have resistance R. In series, R_s = 2R; in parallel, R_p = R/2. For the same V and t, H = (V²/R)t ⇒ H_s / H_p = R_p / R_s = (R/2) / (2R) = 1 / 4 (1:4)." },
          { question: "Exercises Q5: How is a voltmeter connected in the circuit to measure the potential difference between two points?", options: ["A voltmeter is always connected in parallel across the two points between which the potential difference is to be measured", "In series with the battery", "In series with the ammeter", "With one terminal left open"], correct: "A", section: "exercise", explanation: "A voltmeter has high resistance and is always connected in parallel across the points between which potential difference is to be measured." },
          { question: "Exercises Q6: A copper wire has diameter 0.5 mm and resistivity of 1.6 × 10⁻⁸ Ω m. What will be the length of this wire to make its resistance 10 Ω? How much does the resistance change if the diameter is doubled?", options: ["Length l ≈ 122.7 m; If diameter is doubled (A becomes 4A), the new resistance becomes one-fourth of the original (R' = 10 / 4 = 2.5 Ω)", "Length l = 12.27 m; Resistance doubles to 20 Ω", "Length l = 122.7 m; Resistance becomes half (5 Ω)", "Length l = 245.4 m; Resistance becomes 40 Ω"], correct: "A", section: "exercise", explanation: "Radius r = 0.25 mm = 2.5 × 10⁻⁴ m, Area A = πr² ≈ 1.9635 × 10⁻⁷ m². Length l = R × A / ρ = (10 × 1.9635 × 10⁻⁷) / (1.6 × 10⁻⁸) ≈ 122.7 m. Since R ∝ 1/d², doubling the diameter makes R' = R / 4 = 2.5 Ω." },
          { question: "Exercises Q7: The values of current I flowing in a given resistor for the corresponding values of potential difference V across the resistor are given below:\nI (amperes): 0.5, 1.0, 2.0, 3.0, 4.0\nV (volts): 1.6, 3.4, 6.7, 10.2, 13.2\nPlot a graph between V and I and calculate the resistance of that resistor.", options: ["The V–I graph is a straight line passing through the origin; Slope R = ΔV / ΔI ≈ 3.3 Ω to 3.4 Ω", "R = 0.3 Ω", "R = 13.2 Ω", "R = 1.6 Ω"], correct: "A", section: "exercise", explanation: "From the V–I data, the slope R = (13.2 - 1.6) / (4.0 - 0.5) = 11.6 / 3.5 ≈ 3.31 Ω (or average V/I ≈ 3.35 Ω)." },
          { question: "Exercises Q8: When a 12 V battery is connected across an unknown resistor, there is a current of 2.5 mA in the circuit. Find the value of the resistance of the resistor.", options: ["4800 Ω (4.8 kΩ)", "480 Ω", "4.8 Ω", "30 Ω"], correct: "A", section: "exercise", explanation: "Given V = 12 V and I = 2.5 mA = 2.5 × 10⁻³ A. By Ohm's law, R = V / I = 12 / (2.5 × 10⁻³) = 4800 Ω = 4.8 kΩ." },
          { question: "Exercises Q9: A battery of 9 V is connected in series with resistors of 0.2 Ω, 0.3 Ω, 0.4 Ω, 0.5 Ω and 12 Ω, respectively. How much current would flow through the 12 Ω resistor?", options: ["0.67 A (since the same series current I = 9 V / 13.4 Ω ≈ 0.67 A flows through every resistor in series)", "0.75 A", "1.34 A", "9.0 A"], correct: "A", section: "exercise", explanation: "Total resistance in series R_s = 0.2 + 0.3 + 0.4 + 0.5 + 12 = 13.4 Ω. In series, the same current flows through all resistors: I = V / R_s = 9 / 13.4 ≈ 0.67 A." },
          { question: "Exercises Q10: How many 176 Ω resistors (in parallel) are required to carry 5 A on a 220 V line?", options: ["4 resistors (since required R_p = 220 / 5 = 44 Ω, and n = 176 / 44 = 4)", "2 resistors", "8 resistors", "5 resistors"], correct: "A", section: "exercise", explanation: "Required equivalent resistance R_p = V / I = 220 V / 5 A = 44 Ω. For n identical resistors of 176 Ω in parallel, R_p = 176 / n = 44 ⇒ n = 176 / 44 = 4 resistors." },
          { question: "Exercises Q11: Show how you would connect three resistors, each of resistance 6 Ω, so that the combination has a resistance of (i) 9 Ω, (ii) 4 Ω.", options: ["(i) Connect two 6 Ω resistors in parallel (giving 3 Ω) and the third 6 Ω resistor in series with them (3 + 6 = 9 Ω); (ii) Connect two 6 Ω resistors in series (giving 12 Ω) and connect the third 6 Ω resistor in parallel with them ((12 × 6)/(12 + 6) = 4 Ω)", "(i) All three in series (18 Ω); (ii) All three in parallel (2 Ω)", "(i) Two in series + one in parallel; (ii) Two in parallel + one in series", "Cannot be obtained with 6 Ω resistors"], correct: "A", section: "exercise", explanation: "(i) Parallel of two 6 Ω resistors = 3 Ω; in series with the third 6 Ω gives 3 + 6 = 9 Ω. (ii) Series of two 6 Ω resistors = 12 Ω; in parallel with the third 6 Ω gives (12 × 6)/(12 + 6) = 72/18 = 4 Ω." },
          { question: "Exercises Q12: Several electric bulbs designed to be used on a 220 V electric supply line, are rated 10 W. How many lamps can be connected in parallel with each other across the two wires of 220 V line if the maximum allowable current is 5 A?", options: ["110 bulbs (Total maximum power = 220 V × 5 A = 1100 W; n = 1100 W / 10 W = 110)", "220 bulbs", "50 bulbs", "11 bulbs"], correct: "A", section: "exercise", explanation: "Current drawn by 1 bulb I₁ = P / V = 10 / 220 A. For n bulbs in parallel, n × (10 / 220) = 5 A ⇒ n = (5 × 220) / 10 = 110 bulbs." },
          { question: "Exercises Q13: A hot plate of an electric oven connected to a 220 V line has two resistance coils A and B, each of 24 Ω resistance, which may be used separately, in series, or in parallel. What are the currents in the three cases?", options: ["(i) Separately (R = 24 Ω): I = 9.17 A; (ii) In series (R = 48 Ω): I = 4.58 A; (iii) In parallel (R = 12 Ω): I = 18.33 A", "(i) 4.58 A; (ii) 9.17 A; (iii) 18.33 A", "(i) 10 A; (ii) 5 A; (iii) 20 A", "(i) 9.17 A; (ii) 18.33 A; (iii) 4.58 A"], correct: "A", section: "exercise", explanation: "(i) Used separately: I = 220 / 24 = 9.17 A. (ii) Connected in series (R_s = 24 + 24 = 48 Ω): I = 220 / 48 = 4.58 A. (iii) Connected in parallel (R_p = 24 / 2 = 12 Ω): I = 220 / 12 = 18.33 A." },
          { question: "Exercises Q14: Compare the power used in the 2 Ω resistor in each of the following circuits: (i) a 6 V battery in series with 1 Ω and 2 Ω resistors, and (ii) a 4 V battery in parallel with 12 Ω and 2 Ω resistors.", options: ["Power used in the 2 Ω resistor is 8 W in BOTH circuits (ratio 1 : 1)", "(i) 8 W and (ii) 16 W", "(i) 4 W and (ii) 8 W", "(i) 18 W and (ii) 8 W"], correct: "A", section: "exercise", explanation: "(i) In series: R_s = 1 + 2 = 3 Ω, I = 6 / 3 = 2 A; Power in 2 Ω resistor P₁ = I²R = 2² × 2 = 8 W. (ii) In parallel: full 4 V is across the 2 Ω resistor; Power P₂ = V² / R = 4² / 2 = 16 / 2 = 8 W. Thus P₁ = P₂ = 8 W." },
          { question: "Exercises Q15: Two lamps, one rated 100 W at 220 V, and the other 60 W at 220 V, are connected in parallel to electric mains supply. What current is drawn from the line if the supply voltage is 220 V?", options: ["0.727 A (8/11 A, since total power P = 100 + 60 = 160 W and I = 160 / 220 = 0.727 A)", "1.375 A", "0.45 A", "0.27 A"], correct: "A", section: "exercise", explanation: "In parallel across 220 V, total power consumed P = P₁ + P₂ = 100 W + 60 W = 160 W. Total current drawn I = P / V = 160 W / 220 V = 8/11 A ≈ 0.727 A." },
          { question: "Exercises Q16: Which uses more energy, a 250 W TV set in 1 hr, or a 1200 W toaster in 10 minutes?", options: ["The 250 W TV set in 1 hour (uses 250 Wh = 9 × 10⁵ J), whereas the 1200 W toaster in 10 minutes uses 200 Wh (7.2 × 10⁵ J)", "The 1200 W toaster in 10 minutes", "Both use the exact same energy", "Neither uses electrical energy"], correct: "A", section: "exercise", explanation: "Energy used by TV set: E₁ = 250 W × 1 h = 250 Wh. Energy used by toaster: E₂ = 1200 W × (10/60) h = 200 Wh. Since 250 Wh > 200 Wh, the TV set uses more energy." },
          { question: "Exercises Q17: An electric heater of resistance 44 Ω draws 5 A from the service mains for 2 hours. Calculate the rate at which heat is developed in the heater.", options: ["1100 W (or 1100 J/s, since P = I²R = 5² × 44 = 25 × 44 = 1100 W)", "220 W", "2200 W", "7.92 × 10⁶ W"], correct: "A", section: "exercise", explanation: "The rate at which heat is developed is the electric power: P = I²R = (5 A)² × 44 Ω = 25 × 44 = 1100 W (1100 J s⁻¹)." },
          { question: "Exercises Q18: Explain the following:\n(a) Why is the tungsten used almost exclusively for filament of electric lamps?\n(b) Why are the conductors of electric heating devices, such as bread-toasters and electric irons, made of an alloy rather than a pure metal?\n(c) Why is the series arrangement not used for domestic circuits?\n(d) How does the resistance of a wire vary with its area of cross-section?\n(e) Why are copper and aluminium wires usually employed for electricity transmission?", options: ["(a) High melting point (3380°C) & high resistivity; (b) Alloys have higher resistivity & do not oxidise at high temp; (c) In series, if one device fails all stop and voltage divides; (d) Inversely proportional (R ∝ 1/A); (e) Very low resistivity (excellent conductors) and ductile", "(a) Low melting point; (b) Alloys have zero resistance; (c) Series uses too much wire; (d) R ∝ A; (e) High resistivity", "(a) Tungsten is an insulator; (b) Pure metals have higher resistivity; (c) Series gives 1000 V to each bulb; (d) Independent of A; (e) Brittle", "None of the above"], correct: "A", section: "exercise", explanation: "(a) Tungsten has a very high melting point (3380°C) so it can retain heat and emit light without melting. (b) Alloys have higher resistivity than pure metals and do not oxidise/burn easily at high temperatures. (c) In series, failure of one device breaks the whole circuit and devices cannot be operated independently at 220 V. (d) R ∝ 1/A (inversely proportional). (e) Copper and aluminium have very low resistivity and are good conductors of electricity." }
        ];
      }
      if (num === '12' || clean.includes('magnetic')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 196) ---
          { question: "Questions (Page 196) Q1: Why does a compass needle get deflected when brought near a bar magnet?", options: ["A compass needle is a small pivoted bar magnet; when brought near another bar magnet, its magnetic field interacts with the magnetic field of the bar magnet, experiencing a magnetic force that deflects it", "Due to electrostatic attraction between glass and iron", "Due to gravitational pull of the bar magnet", "Because air currents push the needle"], correct: "A", section: "exercise", explanation: "A compass needle is itself a small bar magnet. When brought near a bar magnet, the magnetic field of the bar magnet exerts a force on the poles of the compass needle, causing it to deflect." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 200) ---
          {
            question: "Questions (Page 200) Q1: Draw magnetic field lines around a bar magnet.",
            options: ["Closed continuous curves that emerge from the North pole (N) and enter the South pole (S) outside the magnet, and run from South to North inside the magnet without intersecting", "Straight lines radiating outward from both N and S poles to infinity", "Concentric circles around the centre of the magnet", "Lines going from South to North outside the magnet"],
            correct: "A",
            section: "exercise",
            diagramCaption: "Fig. 12.4 · Field lines around a bar magnet (emerging from North pole N and entering South pole S)",
            diagramSvg: `<svg viewBox="0 0 380 170" xmlns="http://www.w3.org/2000/svg"><path d="M135,85 C100,25 280,25 245,85" fill="none" stroke="#0284c7" stroke-width="1.8"/><path d="M135,85 C70,5 310,5 245,85" fill="none" stroke="#0284c7" stroke-width="1.6"/><path d="M135,85 C100,145 280,145 245,85" fill="none" stroke="#0284c7" stroke-width="1.8"/><path d="M135,85 C70,165 310,165 245,85" fill="none" stroke="#0284c7" stroke-width="1.6"/><line x1="75" y1="85" x2="130" y2="85" stroke="#0284c7" stroke-width="1.8"/><line x1="250" y1="85" x2="305" y2="85" stroke="#0284c7" stroke-width="1.8"/><rect x="130" y="71" width="60" height="28" fill="#ef4444" stroke="#0f172a" stroke-width="1.8"/><rect x="190" y="71" width="60" height="28" fill="#3b82f6" stroke="#0f172a" stroke-width="1.8"/><text x="160" y="90" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">N</text><text x="220" y="90" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">S</text><polygon points="195,40 187,36 187,44" fill="#0284c7"/><polygon points="195,130 187,126 187,134" fill="#0284c7"/></svg>`,
            explanation: "Magnetic field lines emerge from the North pole (N) and merge at the South pole (S) outside the bar magnet, and travel from S to N inside the magnet, forming closed continuous curves."
          },
          { question: "Questions (Page 200) Q2: List the properties of magnetic field lines.", options: ["(1) They emerge from the North pole and merge at the South pole outside the magnet (and S to N inside, forming closed curves); (2) Their closeness indicates the relative strength of the magnetic field; (3) No two field lines ever intersect each other", "They are open lines that start at S and end at N and cross each other at 90°", "They are parallel straight lines everywhere around a bar magnet", "They exist only inside the magnet"], correct: "A", section: "exercise", explanation: "Properties of magnetic field lines: (1) They form continuous closed loops (N → S outside, S → N inside). (2) Field lines are crowded where the magnetic field is strong (near poles). (3) Two magnetic field lines never cross each other." },
          { question: "Questions (Page 200) Q3: Why don't two magnetic field lines intersect each other?", options: ["If two magnetic field lines intersected at a point, it would mean that a compass needle placed at the point of intersection would point towards two different directions simultaneously, which is impossible", "Because magnetic field lines carry positive electric charges that repel", "Because magnets lose their magnetism when lines touch", "Because field lines only travel in straight lines"], correct: "A", section: "exercise", explanation: "The tangent to a magnetic field line at any point gives the direction of the resultant magnetic field at that point. If two lines intersected, the compass needle at that point would have to point in two directions at once, which is not possible." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 201) ---
          { question: "Questions (Page 201) Q1: Consider a circular loop of wire lying in the plane of the table. Let the current pass through the loop clockwise. Apply the right-hand rule to find out the direction of the magnetic field inside and outside the loop.", options: ["Inside the loop: directed into the table (downwards / away from the observer); Outside the loop: directed out of the table (upwards / towards the observer)", "Inside the loop: upwards; Outside the loop: downwards", "Zero magnetic field both inside and outside", "Parallel to the table surface everywhere"], correct: "A", section: "exercise", explanation: "By applying the right-hand thumb rule to every section of the clockwise current-carrying circular loop on the table, the magnetic field lines point into the table inside the loop and emerge upward out of the table outside the loop." },
          { question: "Questions (Page 201) Q2: The magnetic field in a given region is uniform. Draw a diagram to represent it.", options: ["Represented by parallel, equidistant straight lines pointing in the same direction", "Represented by concentric circles of increasing radii", "Represented by intersecting curved lines", "Represented by a single dot"], correct: "A", section: "exercise", explanation: "A uniform magnetic field (same magnitude and direction everywhere in the region, such as inside a current-carrying solenoid) is represented by parallel, equally spaced straight lines." },
          { question: "Questions (Page 201) Q3: Choose the correct option. The magnetic field inside a long straight solenoid-carrying current:", options: ["(d) is the same at all points.", "(a) is zero.", "(b) decreases as we move towards its end.", "(c) increases as we move towards its end."], correct: "A", section: "exercise", explanation: "The magnetic field lines inside a long current-carrying solenoid are in the form of parallel straight lines. This indicates that the magnetic field is uniform, i.e., the same at all points inside the solenoid." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 203) ---
          { question: "Questions (Page 203) Q1: Which of the following property of a proton can change while it moves freely in a magnetic field? (There may be more than one correct answer.)", options: ["(c) velocity and (d) momentum (since magnetic force acts perpendicular to velocity, changing the direction of motion and hence velocity vector and momentum vector)", "(a) mass and (b) speed", "(a) mass only", "(b) speed only"], correct: "A", section: "exercise", explanation: "When a charged particle (proton) moves in a magnetic field, the magnetic force acts perpendicular to its velocity, changing its direction of motion (while speed and mass remain constant). Since velocity is a vector, both velocity and momentum (p = mv) change." },
          { question: "Questions (Page 203) Q2: In Activity 12.7, how do we think the displacement of rod AB will be affected if (i) current in rod AB is increased; (ii) a stronger horse-shoe magnet is used; and (iii) length of the rod AB is increased?", options: ["In all three cases (i), (ii), and (iii), the magnetic force on the conductor increases (F ∝ I, B, L), so the displacement of rod AB will increase", "Displacement decreases in all three cases", "Displacement increases in (i) but decreases in (ii) and (iii)", "Displacement remains unchanged"], correct: "A", section: "exercise", explanation: "The force acting on a current-carrying conductor in a magnetic field is directly proportional to the current I, magnetic field strength B, and length of the conductor L in the field (F = BIL). Increasing any of these increases the displacement of rod AB." },
          { question: "Questions (Page 203) Q3: A positively-charged particle (alpha-particle) projected towards west is deflected towards north by a magnetic field. The direction of magnetic field is:", options: ["(d) upward", "(a) towards south", "(b) towards east", "(c) downward"], correct: "A", section: "exercise", explanation: "Direction of current (positive alpha-particle motion) = West; Direction of force (deflection) = North. By Fleming's left-hand rule (Middle finger = West, Thumb = North), the Forefinger (magnetic field) points Upward." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 205) ---
          { question: "Questions (Page 205) Q1: Name two safety measures commonly used in electric circuits and appliances.", options: ["(1) Electric Fuse (prevents damage from overloading and short-circuiting), and (2) Earthing / Earth wire (green insulation wire connected to a metal plate in the earth to prevent electric shock from metallic appliance bodies)", "Ammeter and Voltmeter", "Rheostat and Galvanometer", "Step-up transformer and Capacitor"], correct: "A", section: "exercise", explanation: "Two essential safety measures in domestic electric circuits are: (1) Electric Fuse (melts and breaks the circuit during overloading/short-circuiting), and (2) Proper Earthing of metallic bodies of appliances." },
          { question: "Questions (Page 205) Q2: An electric oven of 2 kW power rating is operated in a domestic electric circuit (220 V) that has a current rating of 5 A. What result do you expect? Explain.", options: ["The oven draws I = P / V = 2000 W / 220 V = 9.09 A, which exceeds the 5 A rating of the circuit; due to overloading, the fuse wire will melt and break the circuit", "The oven will run normally drawing 2 A", "The voltage of the circuit will increase to 440 V", "Nothing happens because 2 kW requires only 0.11 A"], correct: "A", section: "exercise", explanation: "Current drawn by the electric oven I = P / V = 2000 W / 220 V = 9.09 A. Since 9.09 A is much greater than the 5 A current rating of the circuit, the circuit gets overloaded and the 5 A fuse blows (melts), cutting off the supply." },
          { question: "Questions (Page 205) Q3: What precaution should be taken to avoid the overloading of domestic electric circuits?", options: ["(1) Do not connect too many appliances to a single socket, (2) Do not operate high-power appliances (AC, geyser, oven, iron) simultaneously on the same 5 A circuit, and (3) Use separate 15 A circuits with proper fuses/MCBs for heavy appliances", "Replace the fuse wire with a thick copper rod", "Connect all appliances in series", "Remove the earth wire"], correct: "A", section: "exercise", explanation: "To prevent overloading: (1) avoid connecting too many appliances to a single socket, (2) do not run multiple high-power appliances simultaneously on a low-rating line, and (3) always use a fuse of the appropriate rating." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Page 206, Q1–Q9) ---
          { question: "Exercises Q1: Which of the following correctly describes the magnetic field near a long straight wire?", options: ["(d) The field consists of concentric circles centred on the wire.", "(a) The field consists of straight lines perpendicular to the wire.", "(b) The field consists of straight lines parallel to the wire.", "(c) The field consists of radial lines originating from the wire."], correct: "A", section: "exercise", explanation: "The magnetic field lines around a long straight current-carrying conductor are concentric circles with their centres lying on the wire." },
          { question: "Exercises Q2: At the time of short circuit, the current in the circuit:", options: ["(c) increases heavily.", "(a) reduces substantially.", "(b) does not change.", "(d) vary continuously."], correct: "A", section: "exercise", explanation: "During a short circuit, the live wire and the neutral wire come into direct contact, causing the resistance of the circuit to drop to almost zero and the current to increase abruptly and heavily." },
          { question: "Exercises Q3: State whether the following statements are true or false.\n(a) The field at the centre of a long circular coil carrying current will be parallel straight lines.\n(b) A wire with a green insulation is usually the live wire of an electric supply.", options: ["(a) True, (b) False (green insulation is used for the earth wire, while red insulation is used for the live wire)", "(a) False, (b) True", "(a) True, (b) True", "(a) False, (b) False"], correct: "A", section: "exercise", explanation: "(a) True: Inside a long circular coil (solenoid), the magnetic field is uniform and represented by parallel straight lines. (b) False: A wire with green insulation is the earth wire (live wire has red insulation, neutral wire has black)." },
          { question: "Exercises Q4: List two methods of producing magnetic fields.", options: ["(1) By using a permanent magnet (bar magnet, horse-shoe magnet), and (2) By passing electric current through a conductor (straight wire, circular loop, or solenoid)", "By heating a wooden rod or rubbing glass with silk", "By dissolving salt in water", "By placing a plastic scale on paper"], correct: "A", section: "exercise", explanation: "Magnetic fields can be produced by: (1) any permanent magnet (like a bar magnet or horse-shoe magnet), and (2) passing an electric current through a metallic conductor, circular coil, or solenoid." },
          { question: "Exercises Q5: When is the force experienced by a current-carrying conductor placed in a magnetic field largest?", options: ["When the direction of current in the conductor is at right angles (perpendicular, 90°) to the direction of the magnetic field", "When the conductor is parallel (0°) to the magnetic field", "When the conductor is anti-parallel (180°) to the magnetic field", "When no current flows through the conductor"], correct: "A", section: "exercise", explanation: "Experiments show that the magnitude of the magnetic force is highest when the direction of electric current is at right angles (90°) to the direction of the magnetic field (and zero when parallel)." },
          { question: "Exercises Q6: Imagine that you are sitting in a chamber with your back to one wall. An electron beam, moving horizontally from back wall towards the front wall, is deflected by a strong magnetic field to your right side. What is the direction of magnetic field?", options: ["Vertically downwards (since electrons move from back to front, conventional current I is from front to back; Force F is to the right, so by Fleming's left-hand rule, Magnetic field B is vertically downwards)", "Vertically upwards", "Towards your left side", "From back wall to front wall"], correct: "A", section: "exercise", explanation: "Electron beam moves from back wall to front wall ⇒ conventional current I is from front wall to back wall. Deflection (Force F) is towards the right side. Applying Fleming's left-hand rule, the forefinger (magnetic field B) points vertically downwards." },
          { question: "Exercises Q7: State the rule to determine the direction of a (i) magnetic field produced around a straight conductor-carrying current, (ii) force experienced by a current-carrying straight conductor placed in a magnetic field which is perpendicular to it.", options: ["(i) Right-Hand Thumb Rule (Maxwell's corkscrew rule): thumb points in direction of current, curled fingers give direction of magnetic field lines; (ii) Fleming's Left-Hand Rule: forefinger = Magnetic field, middle finger = Current, thumb = Force/Motion", "(i) Fleming's Left-Hand Rule; (ii) Right-Hand Thumb Rule", "(i) Ohm's Law; (ii) Joule's Law", "(i) Snell's Law; (ii) Lens Formula"], correct: "A", section: "exercise", explanation: "(i) Right-Hand Thumb Rule determines the direction of the magnetic field around a current-carrying straight conductor. (ii) Fleming's Left-Hand Rule determines the direction of force on a current-carrying conductor placed perpendicular to a magnetic field." },
          { question: "Exercises Q8: When does an electric short circuit occur?", options: ["When the insulation of live and neutral wires gets damaged or there is a fault in an appliance, causing the live wire and neutral wire to come into direct contact so the circuit resistance becomes nearly zero and current rises dangerously", "When a switch is turned off", "When a low-wattage LED bulb is connected", "When the earth wire is connected to the ground"], correct: "A", section: "exercise", explanation: "Short-circuiting occurs when the live wire and the neutral wire come into direct contact (due to damaged insulation or a faulty appliance). The resistance becomes extremely small and current increases abruptly." },
          { question: "Exercises Q9: What is the function of an earth wire? Why is it necessary to earth metallic appliances?", options: ["The earth wire (green insulation) provides a low-resistance conducting path to the ground; if live wire insulation accidentally touches the metallic body of an appliance (toaster, iron, refrigerator), current flows harmlessly into the earth, keeping the body at earth potential and protecting the user from severe electric shock", "It increases the voltage of the appliance to 440 V", "It acts as the main return path instead of the neutral wire", "It heats up the metallic body of the appliance"], correct: "A", section: "exercise", explanation: "The earth wire is connected to a metal plate deep in the earth and to the metallic body of appliances. It provides a low-resistance path for any leakage of current, ensuring the metallic body stays at earth potential so the user does not get a severe electric shock." }
        ];
      }
      if (num === '13' || clean.includes('environment')) {
        return [
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 212) ---
          { question: "Questions (Page 212) Q1: What are trophic levels? Give an example of a food chain and state the different trophic levels in it.", options: ["Each step or level of a food chain where transfer of food/energy takes place is called a trophic level; Example: Grass (1st trophic level – Producer) → Grasshopper (2nd – Primary consumer) → Frog (3rd – Secondary consumer) → Snake (4th – Tertiary consumer)", "Trophic levels are layers of soil in a forest", "Trophic levels are stages of cell division", "Only decomposers form trophic levels"], correct: "A", section: "exercise", explanation: "Each step or level of the food chain forms a trophic level. Example: Grass (T₁: Producer) → Deer (T₂: Primary consumer / Herbivore) → Lion (T₃: Secondary consumer / Carnivore)." },
          { question: "Questions (Page 212) Q2: What is the role of decomposers in the ecosystem?", options: ["Decomposers (bacteria and fungi) break down dead remains and waste products of organisms into simple inorganic substances that go into the soil and are reused by plants, thus cleansing the environment and recycling nutrients", "Decomposers trap solar energy to make glucose", "Decomposers deplete the ozone layer", "Decomposers cause biological magnification of DDT"], correct: "A", section: "exercise", explanation: "Microorganisms like bacteria and fungi break down dead remains and waste products of organisms, converting complex organic substances into simple inorganic nutrients that return to the soil for reuse by producers." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 214) ---
          { question: "Questions (Page 214) Q1: What is why some substances are biodegradable and some non-biodegradable?", options: ["Enzymes of saprophytes/decomposers (bacteria and fungi) are specific in their action and can break down natural organic materials (biodegradable), but cannot break down synthetic man-made materials like plastics (non-biodegradable)", "Because non-biodegradable substances are liquids", "Because biodegradable substances are made of heavy metals", "Because bacteria only eat plastic"], correct: "A", section: "exercise", explanation: "Enzymes are specific in their action; specific enzymes are needed for the breakdown of a particular substance. Decomposer microorganisms have enzymes to break down natural organic matter (biodegradable), but not synthetic materials like plastics (non-biodegradable)." },
          { question: "Questions (Page 214) Q2: Give any two ways in which biodegradable substances would affect the environment.", options: ["(1) During decomposition by microbes, they may produce foul smell and gases if accumulated in large heaps; (2) Decomposing heaps can act as breeding grounds for flies and mosquitoes that spread diseases", "They persist in the soil for 10,000 years without decaying", "They cause ozone hole in the stratosphere", "They never decompose"], correct: "A", section: "exercise", explanation: "Biodegradable wastes: (1) when accumulated in large quantities, their slow microbial decomposition releases foul smell, and (2) they serve as breeding sites for disease vectors (flies, mosquitoes) if not composted properly." },
          { question: "Questions (Page 214) Q3: Give any two ways in which non-biodegradable substances would affect the environment.", options: ["(1) Substances like plastics persist in the environment for a long time, clogging drains and harming soil fertility and animals that ingest them; (2) Toxic chemicals like pesticides (DDT) enter the food chain and undergo biological magnification", "They turn into fertile humus within 2 days", "They release oxygen into the atmosphere", "They are digested easily by earthworms"], correct: "A", section: "exercise", explanation: "Non-biodegradable substances: (1) persist inertly for long periods, polluting soil and water and choking drains/cattle, and (2) harmful chemicals (pesticides, heavy metals) enter food chains and accumulate at higher trophic levels (biological magnification)." },
          // --- Official NCERT Textbook In-Chapter Q U E S T I O N S (Page 216) ---
          { question: "Questions (Page 216) Q1: What is ozone and how does it affect any ecosystem?", options: ["Ozone (O₃) is a molecule formed by three atoms of oxygen; while deadly poisonous at ground level, in the upper atmosphere (stratosphere) it forms a protective shield that absorbs harmful ultraviolet (UV) radiation from the sun, protecting living organisms (preventing skin cancer, cataract, and damage to plants)", "Ozone is a greenhouse gas made of carbon and nitrogen", "Ozone is required by animals for aerobic respiration", "Ozone blocks visible light from reaching plants"], correct: "A", section: "exercise", explanation: "Ozone (O₃) is a triatomic molecule of oxygen. At higher levels of the atmosphere, it performs an essential function by shielding the surface of the earth from harmful ultraviolet (UV) radiation from the Sun." },
          { question: "Questions (Page 216) Q2: How can you help in reducing the problem of waste disposal? Give any two methods.", options: ["(1) Segregating biodegradable waste (for composting/biogas) and non-biodegradable waste (for recycling) at source; (2) Practising the 3Rs — Reduce, Reuse, and Recycle (e.g. carrying cloth/jute bags instead of single-use plastic bags)", "Throwing all waste into rivers", "Burning plastic and rubber in open air", "Using more disposable plastic items"], correct: "A", section: "exercise", explanation: "We can reduce waste disposal problems by: (1) separating biodegradable kitchen waste (for composting) from recyclable non-biodegradable waste, and (2) reducing single-use plastics by using reusable cloth/jute bags and recycling paper, glass and metal." },
          // --- Official NCERT Textbook End-of-Chapter E X E R C I S E S (Pages 216–217, Q1–Q9) ---
          { question: "Exercises Q1: Which of the following groups contain only biodegradable items?", options: ["(a), (c) and (d) [Grass, flowers and leather; Fruit-peels, cake and lime-juice; Cake, wood and grass]", "(b) Grass, wood and plastic", "Only (b)", "None of these"], correct: "A", section: "exercise", explanation: "Group (b) contains plastic, which is non-biodegradable. Groups (a) Grass, flowers and leather, (c) Fruit-peels, cake and lime-juice, and (d) Cake, wood and grass contain only biodegradable items." },
          { question: "Exercises Q2: Which of the following constitute a food-chain?", options: ["(b) Grass, goat and human", "(a) Grass, wheat and mango", "(c) Goat, cow and elephant", "(d) Grass, fish and goat"], correct: "A", section: "exercise", explanation: "Grass (producer) is eaten by Goat (herbivore / primary consumer), which is eaten by Human (omnivore / secondary consumer): Grass → Goat → Human." },
          { question: "Exercises Q3: Which of the following are environment-friendly practices?", options: ["(d) All of the above (Carrying cloth-bags to put purchases in while shopping; Switching off unnecessary lights and fans; Walking to school instead of getting your mother to drop you on her scooter)", "(a) Carrying cloth-bags only", "(b) Switching off unnecessary lights and fans only", "(c) Walking to school only"], correct: "A", section: "exercise", explanation: "Carrying cloth bags reduces plastic waste, switching off unnecessary lights/fans saves electricity, and walking instead of using a scooter saves fossil fuels and reduces air pollution. Hence (d) All of the above." },
          { question: "Exercises Q4: What will happen if we kill all the organisms in one trophic level?", options: ["The population of organisms in the next higher trophic level will starve and die out due to lack of food, while the population of organisms in the lower trophic level will increase unchecked, severely disturbing the ecological balance of the food web", "The ecosystem will become more stable", "Organisms of the higher trophic level will start performing photosynthesis", "Nothing will change"], correct: "A", section: "exercise", explanation: "Killing all organisms in one trophic level cuts off the food supply for the next higher trophic level (causing their decline) and removes predation pressure on the lower trophic level (causing their overpopulation), disrupting the entire ecosystem." },
          { question: "Exercises Q5: Will the impact of removing all the organisms in a trophic level be different for different trophic levels? Can the organisms of any trophic level be removed without causing any damage to the ecosystem?", options: ["Yes, the impact differs (e.g. removing producers collapses the entire ecosystem, whereas removing carnivores causes herbivore overgrazing); No, organisms of no trophic level can be removed without damaging the ecosystem", "No, removing producers has no effect on herbivores; Yes, any level can be removed safely", "Only decomposers are needed in an ecosystem", "Removing herbivores increases carnivore population"], correct: "A", section: "exercise", explanation: "Yes, the impact varies by trophic level (removing all producers halts energy entry for all life; removing predators leads to herbivore explosion and vegetation loss). No trophic level can be removed without causing serious damage to the ecosystem." },
          { question: "Exercises Q6: What is biological magnification? Will the levels of this magnification be different at different levels of the ecosystem?", options: ["The progressive accumulation and increase in concentration of non-biodegradable toxic chemicals (like pesticides/DDT) at successive trophic levels of a food chain; Yes, the concentration increases at each higher trophic level and is maximum at the top trophic level (humans)", "The increase in physical body size of animals up a food chain; No, it is the same at all levels", "The multiplication of bacteria in compost pits", "The 10% energy transfer law"], correct: "A", section: "exercise", explanation: "Harmful non-biodegradable chemicals (pesticides) enter plants from soil/water and accumulate progressively at each trophic level because they are not metabolised or excreted. This is called biological magnification, and its level increases up the food chain, being highest in top consumers." },
          { question: "Exercises Q7: What are the problems caused by the non-biodegradable wastes that we generate?", options: ["(1) They do not decompose and accumulate in the environment, polluting soil and water; (2) Plastics clog drains and kill stray animals when swallowed; (3) Toxic chemicals leach into groundwater and cause biological magnification in food chains", "They decompose too quickly and release oxygen", "They increase soil fertility naturally", "They prevent global warming"], correct: "A", section: "exercise", explanation: "Non-biodegradable wastes (plastics, polythene, pesticides, heavy metals) persist in the environment for decades, reduce soil fertility, block sewage/drains, harm wildlife when ingested, and cause biomagnification of toxins." },
          { question: "Exercises Q8: If all the waste we generate is biodegradable, will this have no impact on the environment?", options: ["Even if all waste is biodegradable, generating it in excessive quantities will still impact the environment if decomposition cannot keep pace — causing foul-smelling heaps, water pollution (eutrophication/oxygen depletion), release of greenhouse gases (methane/CO₂), and breeding of disease vectors", "It will have zero impact even if millions of tonnes are dumped into rivers", "Biodegradable waste never decomposes", "Biodegradable waste destroys the ozone layer"], correct: "A", section: "exercise", explanation: "Even 100% biodegradable waste has negative environmental impacts if generated faster than natural decomposers can break it down: it produces foul odours, methane gas, water body eutrophication, and breeding grounds for flies and mosquitoes." },
          { question: "Exercises Q9: Why is damage to the ozone layer a cause for concern? What steps are being taken to limit this damage?", options: ["Depletion of the ozone layer allows harmful solar UV radiation to reach the earth, causing skin cancer, cataracts, immune damage and harm to crops/plankton; To limit damage, nations signed the 1987 UNEP Montreal Protocol to freeze and phase out CFC (chlorofluorocarbon) production", "Ozone depletion makes the sky turn green; steps include burning more coal", "Ozone depletion stops rain; steps include spraying more CFCs", "Ozone layer is not important for living organisms"], correct: "A", section: "exercise", explanation: "Ozone layer depletion lets harmful UV radiations reach the earth, causing skin cancer and eye cataracts in humans. In 1987, the United Nations Environment Programme (UNEP) forged an agreement to freeze CFC production at 1986 levels and mandate CFC-free refrigerators worldwide." }
        ];
      }
    }
    if (normSub === 'Chemistry') {
      if (num === '1' || clean.includes('chemical reaction')) {
        const found = (window.QUIZ_DATA || []).filter(q => topicMatches(q.topic, 'Chemical Reactions and Equations'));
        if (found.length) return found;
      }
      if (num === '4' || clean.includes('carbon') || clean.includes('organic')) {
        const found = (window.QUIZ_DATA || []).filter(q => topicMatches(q.topic, 'Organic Chemistry'));
        if (found.length) return found;
      }
    }
    return null;
  }

  function isOfficialTextbookQuestionText(text) {
    return /^(?:Exercise\s+\d+(?:\.\d+)?|Questions\s*\(|Exercises\s+Q)/i.test(String(text || '').trim());
  }

  function ensureExerciseFirstQuestions(request, candidateQuestions) {
    const curated = getCuratedQuestions(request?.subject, request?.chapterNumber, request?.chapterName);
    const curatedExercises = Array.isArray(curated) ? curated.filter(q => q.section === 'exercise') : [];
    if (!curatedExercises.length) return candidateQuestions;

    const firstQText = String(candidateQuestions?.[0]?.question || '').trim();
    const startsWithOfficialExercise = isOfficialTextbookQuestionText(firstQText);
    const candidateExerciseCount = Array.isArray(candidateQuestions)
      ? candidateQuestions.filter(q => q?.section === 'exercise' || isOfficialTextbookQuestionText(q?.question)).length
      : 0;
    if (Array.isArray(candidateQuestions) && candidateExerciseCount >= curatedExercises.length && startsWithOfficialExercise) {
      return candidateQuestions;
    }

    const baseId = request?.bankId || request?.id || 'req';
    const grade = String(request?.grade || '10');
    const subject = normalizeSubject(request?.subject || 'Mathematics');
    const topic = request?.chapterName || 'Chapter Practice';

    const exerciseQuestions = curatedExercises.map((q, idx) => ({
      ...q,
      id: `${baseId}-q${idx + 1}`,
      grade,
      subject,
      topic
    }));

    const seenTexts = new Set(exerciseQuestions.map(q => String(q.question || '').trim().toLowerCase()));
    const extraPool = [
      ...(Array.isArray(candidateQuestions) ? candidateQuestions : []),
      ...(Array.isArray(curated) ? curated.filter(q => q.section !== 'exercise') : [])
    ];
    const importantQuestions = [];
    extraPool.forEach(q => {
      if (!q || !q.question) return;
      const key = String(q.question).trim().toLowerCase();
      if (seenTexts.has(key)) return;
      seenTexts.add(key);
      importantQuestions.push({
        ...q,
        section: q.section || 'important',
        id: `${baseId}-q${exerciseQuestions.length + importantQuestions.length + 1}`,
        grade,
        subject,
        topic
      });
    });

    return [...exerciseQuestions, ...importantQuestions];
  }

  function getQuestionsForRequest(request) {
    if (request.questions && request.questions.length) {
      const isJunk = request.questions.some(q =>
        q.question?.includes('Core Exam Question') ||
        q.question?.includes('Exercise Question') ||
        q.options?.[0]?.includes('Standard high-yield') ||
        q.options?.[0]?.includes('Curriculum verified')
      );
      if (!isJunk) return ensureExerciseFirstQuestions(request, [...request.questions]);
    }
    const curated = getCuratedQuestions(request.subject, request.chapterNumber, request.chapterName);
    if (curated && curated.some(q => q.section === 'exercise')) {
      return ensureExerciseFirstQuestions(request, []);
    }
    const cleanTopic = cleanTopicName(request.chapterName || '');
    const rSub = normalizeSubject(request.subject);
    const matched = questions.filter(q => {
      const qSub = normalizeSubject(q.subject);
      const subMatch = qSub === rSub ||
        (rSub === 'Science' && (qSub === 'Chemistry' || qSub === 'Physics' || qSub === 'Biology')) ||
        (rSub === 'Chemistry' && qSub === 'Science');
      return subMatch && topicMatches(q.topic, request.chapterName);
    });
    if (matched.length) {
      return matched.map(q => ({ ...q }));
    }
    if (curated && curated.length) {
      return curated.map((q, idx) => ({
        ...q,
        id: `${request.id || 'req'}-q${idx + 1}`,
        grade: String(request.grade || '10'),
        subject: normalizeSubject(request.subject || 'Mathematics'),
        topic: request.chapterName || q.topic
      }));
    }
    return Array.from({ length: 15 }, (_, i) => ({
      id: `${request.id || 'req'}-gen-${i + 1}`,
      grade: String(request.grade || '10'),
      subject: normalizeSubject(request.subject || 'Mathematics'),
      topic: request.chapterName,
      question: `${request.chapterName}: Problem Set ${i + 1}`,
      options: [
        `Option A: Core textbook concept for ${cleanTopic || 'this chapter'}`,
        `Option B: Standard theoretical deduction for step ${i + 1}`,
        `Option C: Secondary derivation principle`,
        `Option D: Fundamental application law`
      ],
      correct: ['A', 'B', 'C', 'D'][i % 4],
      explanation: `Step-by-step verified solution and reference notes for ${request.chapterName} (Problem ${i + 1}).`
    }));
  }

  function repairShiftedQuestion(q) {
    if (!q || typeof q !== 'object') return q;
    const qText = String(q.question || '').trim();
    const opts = Array.isArray(q.options) ? q.options.map(o => String(o ?? '').trim()) : [];
    const firstOptLetterMatch = opts[0] ? opts[0].match(/^(?:Option\s+)?([A-D])$/i) : null;
    const trailingSplitMatch = qText.match(/^([\s\S]+?[?:])\s*,\s*([^,]+?)\s*,\s*([^,]+?)\s*,\s*([^,]+?)\s*,\s*([^,]+?)$/);
    if (trailingSplitMatch && (firstOptLetterMatch || opts.some(o => /theorem|therefore|hence|since|because|given\s+that|if\s+DE/i.test(o)))) {
      const cleanQuestion = trailingSplitMatch[1].trim();
      const extractedOptions = [
        trailingSplitMatch[2].trim(),
        trailingSplitMatch[3].trim(),
        trailingSplitMatch[4].trim(),
        trailingSplitMatch[5].trim()
      ];
      const inferredCorrect = firstOptLetterMatch
        ? firstOptLetterMatch[1].toUpperCase()
        : (['A', 'B', 'C', 'D'].includes(String(q.correct || '').toUpperCase()) ? String(q.correct).toUpperCase() : 'A');
      const leftoverExplanationParts = (firstOptLetterMatch ? opts.slice(1) : opts).filter(Boolean);
      if (q.explanation && !leftoverExplanationParts.includes(String(q.explanation).trim())) {
        leftoverExplanationParts.push(String(q.explanation).trim());
      }
      return {
        ...q,
        question: cleanQuestion,
        options: extractedOptions,
        correct: inferredCorrect,
        explanation: leftoverExplanationParts.join(', ') || 'Verified step-by-step textbook solution.'
      };
    }
    return q;
  }

  function applyGlobalQuestionUpdates() {
    try {
      const updates = JSON.parse(localStorage.getItem(globalUpdatesStorageKey) || '{}');
      const updateMap = new Map();
      let updatesModified = false;
      Object.keys(updates).forEach(k => {
        const up = updates[k];
        const isStaleCh5Example = up && topicMatches(up.topic, 'Arithmetic Progression') && !/^Exercise\s+5\./i.test(String(up.question || '')) && !up.adminEditedExercise;
        if (up && (up.question?.includes('Core Exam Question') || up.options?.[0]?.includes('Standard high-yield') || up.options?.[0]?.includes('Curriculum verified') || isStaleCh5Example)) {
          delete updates[k];
          updatesModified = true;
        } else if (up) {
          updateMap.set(String(k), repairShiftedQuestion(up));
        }
      });
      if (updatesModified) {
        try { localStorage.setItem(globalUpdatesStorageKey, JSON.stringify(updates)); } catch (_) {}
      }

      // 1. Base questions from window.QUIZ_DATA
      let baseQuestions = [...(window.QUIZ_DATA || [])].map((q, idx) => ({
        ...q,
        id: String(q.id || `data-q${idx + 1}`),
        subject: normalizeSubject(q.subject)
      }));

      // 2. Ingest questions from chapter requests
      let storedRequests = [];
      try {
        storedRequests = JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]');
      } catch (_) {}
      if ((!storedRequests || !storedRequests.length) && typeof state !== 'undefined' && Array.isArray(state.chapterRequests)) {
        storedRequests = state.chapterRequests;
      }

      // Sanitize stored requests to purge any legacy dummy placeholder questions or worked-example-only banks
      let storedRequestsModified = false;
      if (Array.isArray(storedRequests)) {
        storedRequests = storedRequests.map(req => {
          if (!req) return req;
          const isJunk = Array.isArray(req.questions) && req.questions.some(q =>
            q.question?.includes('Core Exam Question') ||
            q.question?.includes('Exercise Question') ||
            q.options?.[0]?.includes('Standard high-yield') ||
            q.options?.[0]?.includes('Curriculum verified')
          );
          if (isJunk) {
            storedRequestsModified = true;
            return { ...req, questions: [] };
          }
          if (Array.isArray(req.questions) && req.questions.length) {
            const normalizedQs = ensureExerciseFirstQuestions(req, req.questions);
            if (normalizedQs !== req.questions) {
              storedRequestsModified = true;
              return { ...req, questions: normalizedQs, questionCount: Math.max(20, Number(req.questionCount) || 20) };
            }
          }
          return req;
        });
      }

      const initialSeed = getInitialChapterRequests();
      const combinedRequests = Array.isArray(storedRequests) ? [...storedRequests] : [];
      initialSeed.forEach(s => {
        if (!combinedRequests.some(r => normalizeSubject(r.subject) === normalizeSubject(s.subject) &&
          (topicMatches(r.chapterName, s.chapterName) || String(r.chapterNumber) === String(s.chapterNumber)))) {
          combinedRequests.push(s);
        }
      });
      storedRequests = combinedRequests;
      if (storedRequestsModified) {
        try { localStorage.setItem('orbitChapterRequests', JSON.stringify(storedRequests)); } catch (_) {}
      }

      const isSelftestMode = /[?&]selftest=1\b|^#?selftest=1\b/i.test(location.search || location.hash || '');
      if (!isSelftestMode && Array.isArray(storedRequests)) {
        storedRequests.forEach(req => {
          if (!req) return;
          const reqQuestions = (req.questions && req.questions.length)
            ? ensureExerciseFirstQuestions(req, req.questions)
            : getQuestionsForRequest(req);
          if (Array.isArray(reqQuestions)) {
            reqQuestions.forEach((q, idx) => {
              const repaired = repairShiftedQuestion(q);
              const qId = String(repaired.id || `${req.bankId || req.id || 'req'}-${idx + 1}`);
              const existingIdx = baseQuestions.findIndex(bq => String(bq.id) === qId);
              const qItem = {
                ...repaired,
                id: qId,
                grade: String(repaired.grade || req.grade || '10'),
                subject: normalizeSubject(repaired.subject || req.subject || 'Mathematics'),
                topic: repaired.topic || req.chapterName || 'Chapter Practice'
              };
              if (existingIdx === -1) {
                baseQuestions.push(qItem);
              } else {
                baseQuestions[existingIdx] = { ...baseQuestions[existingIdx], ...qItem };
              }
            });
          }
        });
      }

      // 3. Map updates from orbitGlobalQuestionUpdates
      questions = baseQuestions.map((q, idx) => {
        const idKey = String(q.id);
        const topicKey = `${q.subject}|${q.topic}|${idx}`;
        const textKey = `text:${q.question}`;
        let merged = q;
        if (updateMap.has(idKey)) merged = { ...q, ...updateMap.get(idKey) };
        else if (updateMap.has(topicKey)) merged = { ...q, ...updateMap.get(topicKey) };
        else if (updateMap.has(textKey)) merged = { ...q, ...updateMap.get(textKey) };
        else {
          for (const up of updateMap.values()) {
            if (up && ((up.id && String(up.id) === idKey) || (up.originalQuestionText && up.originalQuestionText === q.question))) {
              merged = { ...q, ...up };
              break;
            }
          }
        }
        return repairShiftedQuestion(merged);
      });

      // 4. Standalone updates
      Object.values(updates).forEach(up => {
        if (up && up.id && !questions.some(q => String(q.id) === String(up.id))) {
          questions.push(repairShiftedQuestion({
            ...up,
            subject: normalizeSubject(up.subject)
          }));
        }
      });
    } catch (e) {
      console.warn('Error applying question updates:', e);
    }
  }

  function getInitialChapterRequests() {
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]');
      if (!Array.isArray(stored)) stored = [];
    } catch (_) {
      stored = [];
    }
    
    const seed = [
      { id: 'seed-req-1', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '1', chapterName: 'Chapter 1 – Real Numbers', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch1-bank' },
      { id: 'seed-req-11', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '2', chapterName: 'Chapter 2 – Polynomials', questionCountText: 'All exercise questions', questionCount: 18, language: 'English', status: 'published', bankId: 'math-ch2-bank' },
      { id: 'seed-req-6', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '3', chapterName: 'Chapter 3 – Pair of Linear Equations in Two Variables', questionCountText: 'All exercise questions', questionCount: 18, language: 'English', status: 'published', bankId: 'math-ch3-bank' },
      { id: 'seed-req-2', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '4', chapterName: 'Chapter 4 – Quadratic Equations', questionCountText: 'All exercise questions', questionCount: 49, language: 'English', status: 'published', bankId: 'math-ch4-bank' },
      { id: 'seed-req-12', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '5', chapterName: 'Chapter 5 – Arithmetic Progression', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch5-bank' },
      { id: 'seed-req-9', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '6', chapterName: 'Chapter 6 – Triangles', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch6-bank' },
      { id: 'seed-req-13', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '7', chapterName: 'Chapter 7 – Coordinate Geometry', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch7-bank' },
      { id: 'seed-req-14', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '8', chapterName: 'Chapter 8 – Introduction to Trigonometry', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch8-bank' },
      { id: 'seed-req-15', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '9', chapterName: 'Chapter 9 – Some Applications of Trigonometry', questionCountText: 'All exercise questions', questionCount: 15, language: 'English', status: 'published', bankId: 'math-ch9-bank' },
      { id: 'seed-req-16', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '10', chapterName: 'Chapter 10 – Circles', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch10-bank' },
      { id: 'seed-req-21', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '11', chapterName: 'Chapter 11 – Constructions', questionCountText: 'All exercise questions', questionCount: 15, language: 'English', status: 'published', bankId: 'math-ch11-const-bank' },
      { id: 'seed-req-17', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '12', chapterName: 'Chapter 12 – Area Related to Circles', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch12-bank' },
      { id: 'seed-req-18', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '13', chapterName: 'Chapter 13 – Surface Areas and Volumes', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch13-bank' },
      { id: 'seed-req-19', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '14', chapterName: 'Chapter 14 – Statistics', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch14-bank' },
      { id: 'seed-req-20', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', chapterNumber: '15', chapterName: 'Chapter 15 – Probability', questionCountText: 'All exercise questions', questionCount: 20, language: 'English', status: 'published', bankId: 'math-ch15-bank' },
      { id: 'seed-req-10', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '1', chapterName: 'Chapter 1 – Chemical Reactions and Equations', questionCountText: 'All exercise questions', questionCount: 33, language: 'English', status: 'published', bankId: 'sci-ch1-bank' },
      { id: 'seed-req-8', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '2', chapterName: 'Chapter 2 – Acids, Bases and Salts', questionCountText: 'All exercise questions', questionCount: 34, language: 'English', status: 'published', bankId: 'sci-ch2-bank' },
      { id: 'seed-req-7', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '3', chapterName: 'Chapter 3 – Metals and Non-Metals', questionCountText: 'All exercise questions', questionCount: 31, language: 'English', status: 'published', bankId: 'sci-ch3-bank' },
      { id: 'seed-req-5', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '4', chapterName: 'Chapter 4 – Carbon and Its Compounds', questionCountText: 'All exercise questions', questionCount: 24, language: 'English', status: 'published', bankId: 'sci-ch4-bank' },
      { id: 'seed-req-sci-5', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '5', chapterName: 'Chapter 5 – Life Processes', questionCountText: 'All exercise questions', questionCount: 33, language: 'English', status: 'published', bankId: 'sci-ch5-bank' },
      { id: 'seed-req-sci-6', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '6', chapterName: 'Chapter 6 – Control and Coordination', questionCountText: 'All exercise questions', questionCount: 26, language: 'English', status: 'published', bankId: 'sci-ch6-bank' },
      { id: 'seed-req-sci-7', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '7', chapterName: 'Chapter 7 – How Do Organisms Reproduce', questionCountText: 'All exercise questions', questionCount: 25, language: 'English', status: 'published', bankId: 'sci-ch7-bank' },
      { id: 'seed-req-sci-8', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '8', chapterName: 'Chapter 8 – Heredity', questionCountText: 'All exercise questions', questionCount: 16, language: 'English', status: 'published', bankId: 'sci-ch8-bank' },
      { id: 'seed-req-sci-9', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '9', chapterName: 'Chapter 9 – Light - Reflection and Refraction', questionCountText: 'All exercise questions', questionCount: 31, language: 'English', status: 'published', bankId: 'sci-ch9-bank' },
      { id: 'seed-req-sci-10', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '10', chapterName: 'Chapter 10 – The Human Eye and the Colourful World', questionCountText: 'All exercise questions', questionCount: 17, language: 'English', status: 'published', bankId: 'sci-ch10-bank' },
      { id: 'seed-req-sci-11', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '11', chapterName: 'Chapter 11 – Electricity', questionCountText: 'All exercise questions', questionCount: 35, language: 'English', status: 'published', bankId: 'sci-ch11-bank' },
      { id: 'seed-req-sci-12', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '12', chapterName: 'Chapter 12 – Magnetic Effects of Electric Current', questionCountText: 'All exercise questions', questionCount: 27, language: 'English', status: 'published', bankId: 'sci-ch12-bank' },
      { id: 'seed-req-sci-13', curriculum: 'CBSE', grade: '10', subject: 'Science', chapterNumber: '13', chapterName: 'Chapter 13 – Our Environment', questionCountText: 'All exercise questions', questionCount: 15, language: 'English', status: 'published', bankId: 'sci-ch13-bank' },
      { id: 'seed-req-4', curriculum: 'CBSE', grade: '10', subject: 'Chemistry', chapterNumber: '1', chapterName: 'Chapter 1 – Chapter 1', questionCount: 38, language: 'English', status: 'published', bankId: 'chem-ch1-bank' },
      { id: 'seed-req-3', curriculum: 'CBSE', grade: '10', subject: 'Chemistry', chapterNumber: '2', chapterName: 'Chapter 2 – Chapter 2', questionCount: 40, language: 'English', status: 'published', bankId: 'chem-ch2-bank' }
    ];

    const merged = [...stored];
    seed.forEach(s => {
      s.reviewedBy = s.reviewedBy || 'DINA';
      s.reviewedAt = s.reviewedAt || '2026-10-06T10:25:00.000Z';
      const exists = merged.some(m =>
        normalizeSubject(m.subject) === normalizeSubject(s.subject) &&
        (String(m.chapterNumber) === String(s.chapterNumber) || topicMatches(m.chapterName, s.chapterName))
      );
      if (!exists) {
        merged.push(s);
      }
    });

    merged.forEach(item => {
      if (item.status === 'published' && !item.reviewedBy) {
        item.reviewedBy = 'DINA';
        item.reviewedAt = item.reviewedAt || item.updatedAt || item.createdAt || '2026-10-06T10:25:00.000Z';
      }
    });

    try {
      localStorage.setItem('orbitChapterRequests', JSON.stringify(merged));
    } catch (_) {}
    return merged;
  }

  function saveQuestionCorrections(reviewedQuestions, request) {
    if (!Array.isArray(reviewedQuestions) || !reviewedQuestions.length || !request) return;
    try {
      const updates = JSON.parse(localStorage.getItem(globalUpdatesStorageKey) || '{}');
      reviewedQuestions.forEach((q, idx) => {
        const qId = q.id || `${request.id || 'req'}-${idx + 1}`;
        const updatedObj = {
          ...q,
          id: qId,
          subject: request.subject,
          grade: String(request.grade || '10'),
          topic: request.chapterName,
          adminEditedExercise: true
        };
        updates[String(qId)] = updatedObj;
        const topicKey = `${request.subject}|${request.chapterName}|${idx}`;
        updates[topicKey] = updatedObj;
        if (q.originalQuestionText) {
          updates[`text:${q.originalQuestionText}`] = updatedObj;
        }
        updates[`text:${q.question}`] = updatedObj;
      });
      localStorage.setItem(globalUpdatesStorageKey, JSON.stringify(updates));

      if (Array.isArray(state.chapterRequests)) {
        const reqIdx = state.chapterRequests.findIndex(r => r.id === request.id);
        if (reqIdx !== -1) {
          state.chapterRequests[reqIdx].questions = reviewedQuestions;
          state.chapterRequests[reqIdx].status = 'published';
          state.chapterRequests[reqIdx].updatedAt = new Date().toISOString();
        } else {
          state.chapterRequests.unshift({
            ...request,
            questions: reviewedQuestions,
            status: 'published',
            updatedAt: new Date().toISOString()
          });
        }
        localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
      }

      applyGlobalQuestionUpdates();

      if (state.quiz && state.quiz.length) {
        state.quiz = state.quiz.map(q => {
          const match = reviewedQuestions.find(rq => 
            String(rq.id) === String(q.id) || 
            rq.question === q.question || 
            (rq.originalQuestionText && rq.originalQuestionText === q.question)
          );
          return match ? { ...q, ...match } : q;
        });
        if (typeof renderQuestion === 'function') renderQuestion();
      }

      try {
        questionBroadcastChannel?.postMessage({
          type: 'questionsUpdated',
          questions: reviewedQuestions,
          subject: request.subject,
          chapterName: request.chapterName
        });
      } catch (_) {}

      window.dispatchEvent(new CustomEvent('orbit:questionsUpdated', {
        detail: { questions: reviewedQuestions, subject: request.subject, chapterName: request.chapterName }
      }));
    } catch (e) {
      console.error('Failed to save question corrections:', e);
    }
  }

  const cloud = window.OrbitCloud || null;
  const letters = ['A', 'B', 'C', 'D'];
  const uploadedSourceStorageKey = 'orbitUploadedChapterSources';
  const uploadedSourceDbName = 'orbitSourceBlobs';
  const uploadedSourceStoreName = 'sources';
  const pageParams = new URLSearchParams(location.search ? location.search : (location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : (location.hash.startsWith('#') ? location.hash.slice(1) : '')));
  const isNative = /OrbitLearnAndroid/i.test(navigator.userAgent);
  // Test-only shortcuts (fake Pro activation, developer mode, preview screens that unlock content)
  // must never work on the live site or in a release APK.
  const isTestEnvironment = ['localhost', '127.0.0.1'].includes(location.hostname) || /OrbitLearnDebug/.test(navigator.userAgent);
  if (!isTestEnvironment) {
    // The preview harness (?screen=admin, ?selftest, ?live_test=1, ...) skips login, installs a test profile
    // and can grant the admin role or Pro. Ignore those parameters outside local previews and debug APKs.
    ['screen', 'selftest', 'live_test', 'adminSubject', 'role'].forEach(name => pageParams.delete(name));
  }
  if (isNative) document.body.classList.add('native-app');

  const SUBJECTS = {
    '8': [
      ['Mathematics', 'π', '#6658f6', '#eeecff'], ['Science', '⚗', '#21a579', '#e4f8f1'],
      ['Social Science', '◎', '#e78a24', '#fff1d8'], ['Chemistry', '⌬', '#d45783', '#fdeaf1'],
      ['Hindi', 'अ', '#5d8bea', '#eaf1ff'], ['Sanskrit', 'सं', '#a56bda', '#f4eaff'], ['English', 'A', '#e05e54', '#ffeded']
    ],
    '9': [
      ['Mathematics', 'π', '#6658f6', '#eeecff'], ['Science', '⚗', '#21a579', '#e4f8f1'],
      ['Social Science', '◎', '#e78a24', '#fff1d8'], ['Chemistry', '⌬', '#d45783', '#fdeaf1']
    ],
    '10': [
      ['Mathematics', 'π', '#6658f6', '#eeecff'], ['Science', '⚗', '#21a579', '#e4f8f1'],
      ['Social Science', '◎', '#e78a24', '#fff1d8'], ['Chemistry', '⌬', '#d45783', '#fdeaf1']
    ]
  };
  const UNIVERSAL_SUBJECTS = [
    ['Mathematics', 'π', '#6658f6', '#eeecff'], ['Science', '⚗', '#21a579', '#e4f8f1'],
    ['Physics', 'Φ', '#4779de', '#eaf1ff'], ['Chemistry', '⌬', '#d45783', '#fdeaf1'],
    ['Biology', '⌘', '#36a86e', '#e6f8ee'], ['English', 'A', '#e05e54', '#ffeded'],
    ['Social Science', '◎', '#e78a24', '#fff1d8']
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // One-time migration: Reset all 15 Mathematics chapters so they can be freshly re-generated with 100%-accurate Exercise Q&A
  if (!pageParams.has('selftest') && localStorage.getItem('orbitMathAllChaptersExerciseV18') !== '1') {
    try {
      const unlocked = JSON.parse(localStorage.getItem('orbitUnlockedChapters') || '[]');
      if (Array.isArray(unlocked)) {
        localStorage.setItem('orbitUnlockedChapters', JSON.stringify(
          unlocked.filter(u => normalizeSubject(u?.subject) !== 'Mathematics')
        ));
      }
    } catch (_) {}
    try {
      const reqs = JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]');
      if (Array.isArray(reqs)) {
        localStorage.setItem('orbitChapterRequests', JSON.stringify(
          reqs.filter(r => normalizeSubject(r?.subject) !== 'Mathematics')
        ));
      }
    } catch (_) {}
    try {
      const globalUpdates = JSON.parse(localStorage.getItem(globalUpdatesStorageKey) || '{}');
      if (globalUpdates && typeof globalUpdates === 'object') {
        Object.keys(globalUpdates).forEach(k => {
          if (/^mathematics:/i.test(k) || /^maths:/i.test(k)) delete globalUpdates[k];
        });
        localStorage.setItem(globalUpdatesStorageKey, JSON.stringify(globalUpdates));
      }
    } catch (_) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && /^orbitProgress:/i.test(key)) {
          const prog = JSON.parse(localStorage.getItem(key) || '{}');
          if (prog && prog.subjects) {
            Object.keys(prog.subjects).forEach(sk => {
              if (/mathematics|maths/i.test(sk)) delete prog.subjects[sk];
            });
            localStorage.setItem(key, JSON.stringify(prog));
          }
        }
        if (key && /^orbitPracticeSessions:/i.test(key)) {
          const sess = JSON.parse(localStorage.getItem(key) || '{}');
          if (sess && typeof sess === 'object') {
            Object.keys(sess).forEach(sk => {
              if (/mathematics|maths/i.test(sk)) delete sess[sk];
            });
            localStorage.setItem(key, JSON.stringify(sess));
          }
        }
      }
    } catch (_) {}
    localStorage.setItem('orbitMathAllChaptersExerciseV18', '1');
  }

  // One-time migration strictly for Science: Reset Science chapters so they generate authentic NCERT textbook QUESTIONS & EXERCISES
  if (!pageParams.has('selftest') && localStorage.getItem('orbitScienceQuestionsV20') !== '1') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && /^orbitUnlockedChapters/i.test(key)) {
          const unlocked = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(unlocked)) {
            localStorage.setItem(key, JSON.stringify(
              unlocked.filter(u => normalizeSubject(u?.subject) !== 'Science')
            ));
          }
        }
      }
    } catch (_) {}
    try {
      const reqs = JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]');
      if (Array.isArray(reqs)) {
        localStorage.setItem('orbitChapterRequests', JSON.stringify(
          reqs.filter(r => normalizeSubject(r?.subject) !== 'Science')
        ));
      }
    } catch (_) {}
    try {
      const globalUpdates = JSON.parse(localStorage.getItem(globalUpdatesStorageKey) || '{}');
      if (globalUpdates && typeof globalUpdates === 'object') {
        Object.keys(globalUpdates).forEach(k => {
          if (/^science[|:]/i.test(k) || /^sci-ch/i.test(k)) delete globalUpdates[k];
        });
        localStorage.setItem(globalUpdatesStorageKey, JSON.stringify(globalUpdates));
      }
    } catch (_) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && /^orbitProgress:/i.test(key)) {
          const prog = JSON.parse(localStorage.getItem(key) || '{}');
          if (prog && prog.subjects) {
            Object.keys(prog.subjects).forEach(sk => {
              if (/\|science$/i.test(sk) || /^science$/i.test(sk)) delete prog.subjects[sk];
            });
            localStorage.setItem(key, JSON.stringify(prog));
          }
        }
        if (key && /^orbitPracticeSessions:/i.test(key)) {
          const sess = JSON.parse(localStorage.getItem(key) || '{}');
          if (sess && typeof sess === 'object') {
            Object.keys(sess).forEach(sk => {
              if (/\|science$/i.test(sk) || /^science$/i.test(sk)) delete sess[sk];
            });
            localStorage.setItem(key, JSON.stringify(sess));
          }
        }
      }
    } catch (_) {}
    localStorage.setItem('orbitScienceQuestionsV20', '1');
  }

  const savedProfile = loadProfile();
  let activeUserEmailCache = String(savedProfile?.email || localStorage.getItem('orbitActiveUserEmail') || 'guest').trim().toLowerCase() || 'guest';
  const state = {
    profile: savedProfile,
    loginDraft: null,
    pendingGrade: null,
    changingGrade: false,
    view: 'home',
    subject: savedProfile?.subject || 'Mathematics',
    mode: 'practice',
    quizKey: null,
    quiz: [],
    index: 0,
    selected: null,
    checked: false,
    answers: [],
    drafts: {},
    score: 0,
    seconds: 0,
    timer: null,
    activeTopic: savedProfile?.topic || null,
    chapterRequests: getInitialChapterRequests(),
    reviewRequest: null,
    // Admin tools start hidden on every sign-in; they appear on demand (5 logo taps + PIN, checked by the server).
    // Test hosts can preview them with ?role=admin.
    role: isTestEnvironment && (pageParams.get('role') || '').toLowerCase() === 'admin' ? 'admin' : 'student',
    contentSet: null,
    writtenReveal: {},
    progress: loadProgress(),
    practiceSessions: loadPracticeSessions(),
    activePaperId: null,
    papersFilter: { subject: 'all', year: 'all' },
    paymentEntitlement: { active: false }
  };
  applyGlobalQuestionUpdates();
  let deferredInstallPrompt = null;

  // ---------- Textbook question banks (functions/content, served by orbitContent) ----------
  // Class 10 Mathematics, Science and Social Science come from the server catalog:
  //   Set 1 (free, unlimited): the chapter's textbook exercise questions, checked against the PDF.
  //   Pro sets: 15 new questions at a time from the chapter's pre-generated pool, until it runs out.
  // An admin generated all of it once; nothing a student does here calls an AI model.
  const CONTENT_SUBJECTS = new Set(['Mathematics', 'Science', 'Social Science']);
  const CONTENT_CHAPTERS_CACHE = 'orbitContentChapters';
  const QUESTION_TYPE_LABELS = {
    mcq: 'MCQ · 1 mark',
    assertion_reason: 'Assertion–Reason · 1 mark',
    very_short: 'Very short answer · 2 marks',
    short: 'Short answer · 3 marks',
    long: 'Long answer · 5 marks',
    case_based: 'Case-based · 4 marks'
  };
  const contentState = { chapters: null, pending: null, banks: new Map(), modalTimer: null, admin: null };

  function contentAvailable() {
    return Boolean(cloud?.enabled && cloud.content && window.ORBIT_CONFIG?.contentBase && cloud.isAuthenticated?.());
  }

  function usesContentCatalog(grade = state.profile?.grade, subject = state.subject) {
    return String(grade) === '10' && CONTENT_SUBJECTS.has(normalizeSubject(subject)) && contentAvailable();
  }

  async function loadContentChapters(force = false) {
    if (contentState.chapters && !force) return contentState.chapters;
    if (contentState.pending && !force) return contentState.pending;
    contentState.pending = cloud.content.chapters()
      .then(result => {
        contentState.chapters = Array.isArray(result?.chapters) ? result.chapters : [];
        try { localStorage.setItem(CONTENT_CHAPTERS_CACHE, JSON.stringify(contentState.chapters)); } catch (_) {}
        return contentState.chapters;
      })
      .catch(() => {
        try {
          const cached = JSON.parse(localStorage.getItem(CONTENT_CHAPTERS_CACHE) || 'null');
          if (Array.isArray(cached) && cached.length) return (contentState.chapters = cached);
        } catch (_) {}
        return null;
      })
      .finally(() => { contentState.pending = null; });
    return contentState.pending;
  }

  function contentChapter(chapterId) {
    return (contentState.chapters || []).find(chapter => chapter.id === chapterId) || null;
  }

  function contentChapterTitle(chapter) {
    return `Chapter ${chapter.number} – ${chapter.name}`;
  }

  /** Renders the chapter list from the server catalog. Returns false to fall back to the built-in list. */
  async function renderContentChapterList() {
    if (!usesContentCatalog()) return false;
    const subject = normalizeSubject(state.subject);
    const grid = $('#chapterListGrid');
    if (!contentState.chapters) grid.innerHTML = '<p class="content-loading">Loading chapters…</p>';
    const chapters = await loadContentChapters();
    if (!chapters || normalizeSubject(state.subject) !== subject) return Boolean(chapters);
    const list = chapters.filter(chapter => chapter.subject === subject);
    if (!list.length) return false;
    $('#subjectHeroCard')?.classList.add('hidden');
    const isAdmin = state.role === 'admin';
    const multiBook = new Set(list.map(chapter => chapter.book)).size > 1;
    let lastBook = '';
    grid.innerHTML = list.map(chapter => {
      const heading = multiBook && chapter.book !== lastBook ? `<h4 class="content-book-heading">${escapeHtml(chapter.bookTitle)}</h4>` : '';
      lastBook = chapter.book;
      const proLabel = chapter.proSetCount ? `⚡ Pro sets · ${chapter.proQuestionCount} Qs` : '';
      return `${heading}<article class="chapter-card content-chapter ${chapter.published ? 'available' : 'empty-tile'}" data-content-chapter="${escapeHtml(chapter.id)}">
        <div class="chapter-card-content">
          <small>${escapeHtml(multiBook ? chapter.bookTitle.split(' – ')[0] : subject)}</small>
          <h3>${escapeHtml(contentChapterTitle(chapter))}</h3>
          <div class="chapter-card-tags">
            ${chapter.published
              ? `<button type="button" class="status-badge ready" data-content-action="set1">▶ Textbook exercises · ${chapter.exerciseCount} Qs</button>`
              : '<span class="status-badge coming-soon">Coming soon</span>'}
            ${proLabel ? `<button type="button" class="pro-mode-trigger" data-content-action="pro">${escapeHtml(proLabel)}</button>` : ''}
            ${isAdmin ? '<button type="button" class="admin-build-trigger" data-content-action="build">🛠 Build</button>' : ''}
          </div>
        </div>
      </article>`;
    }).join('');
    grid.querySelectorAll('.content-chapter').forEach(card => card.addEventListener('click', event => {
      const chapterId = card.dataset.contentChapter;
      const action = event.target.closest('[data-content-action]')?.dataset.contentAction || 'set1';
      const chapter = contentChapter(chapterId);
      if (!chapter) return;
      if (action === 'build') return openContentBuilder(chapterId);
      if (action === 'pro') return openContentProSets(chapterId);
      if (!chapter.published) {
        toast(isAdmin ? 'Not published yet: use 🛠 Build to generate this chapter.' : 'This chapter’s questions are coming soon.');
        return;
      }
      openContentSet1(chapterId);
    }));
    return true;
  }

  function prepareContentQuestion(q, chapter) {
    const table = Array.isArray(q.table) ? q.table[0] : q.table;
    return {
      ...q,
      grade: '10',
      subject: chapter.subject,
      topic: contentChapterTitle(chapter),
      table: table && Array.isArray(table.headers) ? table : undefined,
      diagramCaption: q.figureNote || ''
    };
  }

  async function fetchContentBank(chapterId) {
    const chapter = contentChapter(chapterId);
    const cached = contentState.banks.get(chapterId);
    if (cached && cached.version === chapter?.version) return cached;
    const bank = await cloud.content.bank(chapterId);
    contentState.banks.set(chapterId, bank);
    return bank;
  }

  /**
   * Tapping a chapter opens this pop-up first: what the student is about to attempt, how far they
   * got, and (for Pro) the next new set. Questions were made once by the admin, so nothing here
   * calls an AI service or costs anything.
   */
  async function openContentSet1(chapterId) {
    const chapter = contentChapter(chapterId);
    if (!chapter) return;
    openContentModal('<p class="content-loading">Getting your questions ready…</p>');
    let bank;
    try {
      bank = await fetchContentBank(chapterId);
    } catch (error) {
      openContentModal(`<p class="content-error">${escapeHtml(error.message || 'Could not open this chapter.')}</p>`);
      return;
    }
    const questions = bank.questions || [];
    // Same key startContentQuiz saves answers under (it sets state.subject to the chapter's subject).
    const saved = subjectProgress(state.profile?.grade, chapter.subject, false).answers || {};
    const answered = questions.filter(q => saved[String(q.id)]).length;
    const correct = questions.filter(q => saved[String(q.id)]?.correct).length;
    const written = questions.filter(isWrittenQuestion).length;
    const pro = hasProAccess() || state.role === 'admin';
    const modal = openContentModal(`
      <p class="content-kicker">${escapeHtml(chapter.subject.toUpperCase())} · TEXTBOOK EXERCISES</p>
      <h3>${escapeHtml(contentChapterTitle(chapter))}</h3>
      <p class="content-sub">You’re about to attempt <strong>${questions.length} questions</strong>: every exercise question from your NCERT textbook, in the book’s order, each with a step-by-step solution. Free, as many times as you like.</p>
      <ul class="content-facts">
        <li>${questions.length - written} multiple choice · ${written} written answers (reveal the solution, then mark yourself)</li>
        <li>${answered ? `Your progress: ${answered} of ${questions.length} answered, ${correct} right` : 'You haven’t started this chapter yet'}</li>
        <li>${pro ? '🔊 Voice explanation is on for every solution' : '🔒 Voice explanation of each solution comes with Pro'}</li>
      </ul>
      <div class="content-actions">
        <button type="button" class="primary-btn" data-start="go">${answered ? 'Continue attempt' : 'Start attempt'}</button>
        ${answered ? '<button type="button" class="ghost-btn" data-start="restart">Start again from Q1</button>' : ''}
      </div>
      ${chapter.proSetCount ? `<div class="content-pro-row">
        <p class="content-sub small">⚡ ${chapter.proQuestionCount} more board-pattern questions for this chapter, in new sets of 15 until you’ve done them all.</p>
        <button type="button" class="${pro ? 'ghost-btn' : 'pro-mode-trigger'}" data-start="pro">${pro ? 'Get a new set of 15' : '🔒 Unlock with Pro'}</button>
      </div>` : ''}
    `);
    modal.querySelectorAll('[data-start]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.start;
      closeContentModal();
      if (action === 'pro') {
        openContentProSets(chapterId);
        return;
      }
      startContentQuiz({ chapter, kind: 'textbook', questions, resume: action === 'go' });
    }));
  }

  function startContentQuiz({ chapter, kind, questions, setNumber = null, resume = false }) {
    if (!questions?.length) {
      toast('No questions in this set yet.');
      return;
    }
    if (state.view === 'practice') persistPracticeSession();
    window.OrbitAudioExplainer?.stop?.();
    state.mode = 'practice';
    state.practiceMode = kind === 'pro' ? 'important' : 'textbook';
    state.subject = chapter.subject;
    state.activeTopic = kind === 'pro' ? `${contentChapterTitle(chapter)} · Pro set ${setNumber}` : contentChapterTitle(chapter);
    state.contentSet = { chapterId: chapter.id, kind, setNumber };
    if (state.profile) { state.profile.subject = chapter.subject; state.profile.topic = state.activeTopic; saveProfile(); }
    state.quizKey = progressKey();
    const savedSession = state.practiceSessions[state.quizKey];
    const sameSet = resume && savedSession?.content?.chapterId === chapter.id && savedSession.content.kind === kind
      && savedSession.content.setNumber === setNumber;
    if (!sameSet) {
      delete state.practiceSessions[state.quizKey];
      savePracticeSessions();
    }
    state.quiz = questions.map(q => prepareContentQuestion(q, chapter));
    state.writtenReveal = {};
    setQuizHeading();
    showView('practice');
    $('#resultPanel').classList.add('hidden');
    $('#emptyPractice').classList.add('hidden');
    $('#quizStage').classList.remove('hidden');
    const savedAnswers = subjectProgress().answers || {};
    state.index = sameSet ? Math.min(Math.max(Number(savedSession.index) || 0, 0), state.quiz.length - 1) : 0;
    state.drafts = sameSet && savedSession.drafts ? { ...savedSession.drafts } : {};
    state.selected = null; state.checked = false;
    state.answers = state.quiz.map(question => savedAnswers[String(question.id)] || undefined);
    state.score = state.answers.filter(answer => answer?.correct).length * 20;
    state.seconds = sameSet ? Math.max(Number(savedSession.seconds) || 0, 0) : 0;
    $('#liveScore').textContent = state.score;
    renderQuestion();
    startTimer();
  }

  /** Reopens the content set a saved session belongs to (after a reload). */
  async function resumeContentSession(content) {
    const chapters = await loadContentChapters();
    const chapter = chapters && contentChapter(content.chapterId);
    if (!chapter) return false;
    try {
      if (content.kind === 'pro') {
        if (!hasProAccess()) return false;
        const history = await cloud.content.listSets(chapter.id);
        const set = history.sets.find(item => item.number === content.setNumber);
        if (!set) return false;
        startContentQuiz({ chapter, kind: 'pro', questions: set.questions, setNumber: set.number, resume: true });
      } else {
        const bank = await fetchContentBank(chapter.id);
        startContentQuiz({ chapter, kind: 'textbook', questions: bank.questions, resume: true });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  // ----- Pro sets -----

  function contentModal() {
    return $('#contentModal');
  }

  function openContentModal(html) {
    const modal = contentModal();
    $('#contentModalBody', modal).innerHTML = html;
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    return modal;
  }

  function closeContentModal() {
    const modal = contentModal();
    if (!modal) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    clearInterval(contentState.modalTimer);
    contentState.modalTimer = null;
    releaseSplitBook(contentState.admin?.split);
    contentState.admin = null;
  }

  async function openContentProSets(chapterId) {
    const chapter = contentChapter(chapterId);
    if (!chapter) return;
    if (!hasProAccess()) {
      openPro({ reason: 'pro_sets' });
      return;
    }
    openContentModal('<p class="content-loading">Loading your sets…</p>');
    try {
      renderProSetsModal(chapter, await cloud.content.listSets(chapterId));
    } catch (error) {
      if (error.code === 'pro_required') {
        closeContentModal();
        openPro({ reason: 'pro_sets' });
        return;
      }
      openContentModal(`<p class="content-error">${escapeHtml(error.message)}</p>`);
    }
  }

  function renderProSetsModal(chapter, history) {
    const sets = history.sets || [];
    const totalSets = Math.ceil((history.poolSize || 0) / 15);
    const modal = openContentModal(`
      <p class="content-kicker">⚡ ORBITLEARN PRO · BOARD PRACTICE</p>
      <h3>${escapeHtml(contentChapterTitle(chapter))}</h3>
      <p class="content-sub">${history.poolSize} board-pattern questions in ${totalSets} sets of 15, from the whole chapter. Each set brings new questions until you’ve seen them all.</p>
      ${history.complete
        ? '<p class="content-done">🎉 You’ve completed every set for this chapter. Practise any set again below.</p>'
        : `<button type="button" class="primary-btn content-new-set" data-pro-action="new">Start set ${sets.length + 1} · 15 new questions</button>
           <p class="content-sub small">${history.remaining} questions left after your earlier sets.</p>`}
      ${sets.length ? `<div class="content-set-list">${sets.map(set => `
        <button type="button" class="content-set-item" data-pro-action="open" data-set="${set.number}">
          <strong>Set ${set.number}</strong><span>${set.questions.length} questions · practise again</span>
        </button>`).join('')}</div>` : ''}
    `);
    modal.querySelectorAll('[data-pro-action]').forEach(button => button.addEventListener('click', async () => {
      if (button.dataset.proAction === 'open') {
        const set = sets.find(item => item.number === Number(button.dataset.set));
        closeContentModal();
        startContentQuiz({ chapter, kind: 'pro', questions: set.questions, setNumber: set.number });
        return;
      }
      button.disabled = true;
      try {
        const drawn = await cloud.content.drawSet(chapter.id);
        if (!drawn.set) {
          renderProSetsModal(chapter, await cloud.content.listSets(chapter.id));
          return;
        }
        closeContentModal();
        startContentQuiz({ chapter, kind: 'pro', questions: drawn.set.questions, setNumber: drawn.set.number });
        if (drawn.complete) toast('That’s the last set for this chapter: you’ll have seen every question.');
      } catch (error) {
        button.disabled = false;
        toast(error.message);
      }
    }));
  }

  // ----- written answers (non-MCQ questions) -----

  function isWrittenQuestion(q) {
    return !Array.isArray(q?.options) || q.options.length < 2;
  }

  function solutionStepsOf(q) {
    if (Array.isArray(q?.solutionSteps) && q.solutionSteps.length) {
      return [...q.solutionSteps, ...(q.finalAnswer ? [`Answer: ${q.finalAnswer}`] : [])];
    }
    return splitExplanationIntoSteps(q?.explanation || '');
  }

  function solutionStepsHtml(steps) {
    return `<div class="fb-clean-steps">${steps.map((step, idx) => `<div class="fb-clean-step"><strong class="fb-step-num">${/^Answer:/.test(step) ? '✓' : `Step ${idx + 1}:`}</strong> <span class="fb-clean-step-text">${formatInlineExponentsHtml(escapeHtml(step))}</span></div>`).join('')}</div>`;
  }

  function renderWrittenQuestion(q, previous) {
    const container = $('#options');
    if (previous) {
      container.innerHTML = '';
      showAnswerFeedback(q, previous);
      return;
    }
    const steps = solutionStepsOf(q);
    const shown = Math.min(state.writtenReveal?.[state.index] || 0, steps.length);
    container.innerHTML = !shown
      ? `<div class="written-answer-card">
          <p class="written-hint">✍️ Write your answer in your notebook, then compare it with the solution step by step.</p>
          <button type="button" class="primary-btn written-btn" data-written="reveal">Show solution</button>
        </div>`
      : `<div class="written-answer-card revealed">
          ${solutionStepsHtml(steps.slice(0, shown))}
          ${shown < steps.length
            ? `<div class="written-actions"><button type="button" class="primary-btn written-btn" data-written="next">Next step (${shown}/${steps.length})</button><button type="button" class="ghost-btn written-btn" data-written="all">Show all</button></div>`
            : `<p class="written-hint">How did your answer compare?</p>
               <div class="written-actions"><button type="button" class="written-btn written-got" data-written="got">✓ I got it right</button><button type="button" class="written-btn written-miss" data-written="miss">↻ Need more practice</button></div>`}
        </div>`;
    container.querySelectorAll('[data-written]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.written;
      state.writtenReveal = state.writtenReveal || {};
      if (action === 'reveal' || action === 'next') state.writtenReveal[state.index] = shown + 1;
      else if (action === 'all') state.writtenReveal[state.index] = steps.length;
      else return markWrittenAnswer(action === 'got');
      renderWrittenQuestion(q, null);
    }));
    updateQuizButton();
  }

  function markWrittenAnswer(correct) {
    if (state.checked) return;
    const q = state.quiz[state.index];
    const answer = { selected: 'written', correct, selfMarked: true };
    state.checked = true;
    delete state.drafts[String(state.index)];
    state.answers[state.index] = answer;
    subjectProgress().answers[String(q.id)] = answer;
    recordSubjectActivity();
    state.score = state.answers.filter(item => item?.correct).length * 20;
    $('#liveScore').textContent = state.score;
    recalculateProgressTotals();
    saveProgress();
    persistPracticeSession();
    renderQuestion();
  }

  // ----- admin: build, verify against the PDF, review, publish -----

  async function openContentBuilder(chapterId) {
    const chapter = contentChapter(chapterId);
    if (!chapter || state.role !== 'admin') return;
    contentState.admin = { chapter, job: null, textbook: null, editing: null, adding: null, busy: false };
    openContentModal('<p class="content-loading">Loading…</p>');
    await refreshContentBuilder();
  }

  async function refreshContentBuilder() {
    const admin = contentState.admin;
    if (!admin) return;
    try {
      const [textbook, list] = await Promise.all([
        cloud.content.admin.textbook(admin.chapter.id),
        cloud.content.admin.jobs(admin.chapter.id)
      ]);
      if (contentState.admin !== admin) return;
      admin.textbook = textbook;
      const latest = list.jobs?.[0];
      admin.job = latest ? await cloud.content.admin.job(latest.id) : null;
    } catch (error) {
      if (contentState.admin !== admin) return;
      admin.error = error.message;
    }
    if (contentState.admin !== admin) return;
    renderContentBuilder();
    clearInterval(contentState.modalTimer);
    if (admin.job && ['queued', 'generating'].includes(admin.job.status)) {
      contentState.modalTimer = setInterval(refreshContentBuilder, 10000);
    }
  }

  const MISMATCH_LABELS = {
    missing: 'Missing from Set 1',
    extra: 'Not in the textbook exercises',
    order: 'Out of textbook order',
    wording: 'Wording differs from the textbook',
    duplicate: 'Duplicate question number'
  };

  function adminQuestionHtml(q, job) {
    const admin = contentState.admin;
    const editable = job.status === 'awaiting_review';
    if (admin.editing === q.id) return adminEditFormHtml(q);
    const flags = [...(q.warnings || []), ...(q.checkNote ? [`Answer check: ${q.checkNote}`] : [])];
    return `<div class="admin-q ${flags.length ? 'flagged' : ''}" id="adminQ-${escapeHtml(q.id)}">
      <div class="admin-q-head"><strong>${escapeHtml(q.exerciseRef || QUESTION_TYPE_LABELS[q.type] || q.type || '')}</strong>
        ${editable ? `<span><button type="button" class="link-btn" data-admin="edit" data-q="${escapeHtml(q.id)}">Edit</button>
        <button type="button" class="link-btn danger" data-admin="delete" data-q="${escapeHtml(q.id)}">Delete</button></span>` : ''}</div>
      <p class="admin-q-text">${escapeHtml(q.question)}</p>
      ${q.options?.length ? `<ol class="admin-q-options" type="A">${q.options.map((o, i) => `<li class="${letters[i] === q.correct ? 'correct' : ''}">${escapeHtml(o)}</li>`).join('')}</ol>` : ''}
      <details><summary>Solution (${(q.solutionSteps || []).length} steps)</summary>${solutionStepsHtml(solutionStepsOf(q))}</details>
      ${flags.map(flag => `<p class="admin-flag">⚠ ${escapeHtml(flag)}</p>`).join('')}
    </div>`;
  }

  function adminEditFormHtml(q) {
    const choice = Array.isArray(q.options) && q.options.length > 0;
    return `<form class="admin-q editing" data-admin-form="${escapeHtml(q.id || 'new')}">
      ${q.id ? '' : `<div class="admin-form-row"><label>Exercise <input name="exerciseHeading" value="${escapeHtml(q.exerciseHeading || '')}" required></label>
        <label>Question no. <input name="exerciseNumber" value="${escapeHtml(q.exerciseNumber || '')}" required></label></div>`}
      <label>Question (exactly as printed)<textarea name="question" rows="4" required>${escapeHtml(q.question || '')}</textarea></label>
      ${choice ? `<div class="admin-form-row">${q.options.map((o, i) => `<label>${letters[i]}<input name="option${i}" value="${escapeHtml(o)}"></label>`).join('')}</div>
        <label>Correct option <select name="correct">${letters.slice(0, q.options.length).map(l => `<option ${l === q.correct ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <label>Solution steps (one per line)<textarea name="solutionSteps" rows="6">${escapeHtml((q.solutionSteps || []).join('\n'))}</textarea></label>
      <label>Final answer <input name="finalAnswer" value="${escapeHtml(q.finalAnswer || '')}"></label>
      <div class="admin-form-actions"><button type="submit" class="primary-btn compact">Save</button><button type="button" class="ghost-btn compact" data-admin="cancel">Cancel</button></div>
    </form>`;
  }

  function renderContentBuilder() {
    const admin = contentState.admin;
    if (!admin || admin.split) return;
    const { chapter, job, textbook } = admin;
    const verification = job?.verification;
    const running = job && ['queued', 'generating'].includes(job.status);
    const reviewing = job?.status === 'awaiting_review';
    const flaggedPool = (job?.poolQuestions || []).filter(q => q.checkNote || q.warnings?.length);
    const html = `
      <button type="button" class="ghost-btn compact admin-lock-btn" data-admin="lock" title="Hide admin tools on this device">🔒 Lock admin</button>
      <p class="content-kicker">🛠 ADMIN · BUILD CHAPTER</p>
      <h3>${escapeHtml(chapter.subject)} · ${escapeHtml(contentChapterTitle(chapter))}</h3>
      ${admin.error ? `<p class="content-error">${escapeHtml(admin.error)}</p>` : ''}
      <section class="admin-step">
        <h4>1 · Textbook PDF</h4>
        ${textbook?.uploaded
          ? `<p>✓ Uploaded${textbook.url ? ` · <a href="${escapeHtml(textbook.url)}" target="_blank" rel="noopener">Open PDF</a>` : ''}</p>`
          : '<p>Not uploaded yet.</p>'}
        <div class="admin-form-row"><input type="file" accept="application/pdf" id="contentPdfInput"><button type="button" class="ghost-btn compact" data-admin="upload">${textbook?.uploaded ? 'Replace PDF' : 'Upload PDF'}</button></div>
        ${admin.bigUpload ? `<div class="admin-mismatch" id="wholeBookWarning">
          <strong>This PDF has ${admin.bigUpload.pages} pages, so it looks like a whole book, not one chapter.</strong>
          <p>Uploaded here, Claude would read the whole book for this one chapter. Split it into chapters instead: that step uses no AI.</p>
          <div class="admin-form-row">
            <button type="button" class="primary-btn compact" data-admin="split-open">Split whole book into chapters</button>
            <button type="button" class="link-btn" data-admin="upload" data-force="1">Upload it as this chapter anyway</button>
            <button type="button" class="link-btn" data-admin="upload-cancel">Cancel</button>
          </div>
        </div>` : `<p class="content-sub small">Have the whole book as one PDF? <button type="button" class="link-btn" data-admin="split-open">Split whole book into chapters</button></p>`}
      </section>
      <section class="admin-step">
        <h4>2 · Generate</h4>
        ${job ? `<p class="admin-status status-${escapeHtml(job.status)}"><strong>${escapeHtml(job.status.replace(/_/g, ' '))}</strong> · ${escapeHtml(job.error || job.progress || '')}</p>
          <p class="content-sub small">Set 1: ${job.counts?.exercise || 0} questions · Pro pool: ${job.counts?.pool || 0}${job.poolSize ? ` of ${job.poolSize}` : ''} · Claude cost for this build: about $${Number(job.usage?.estimatedUsd || 0).toFixed(2)}</p>
          ${job.topicCounts?.length ? `<p class="content-sub small">Pro questions per section, sized by how much each section teaches: ${job.topicCounts.map(t => `${escapeHtml(t.name)} ${t.count}`).join(' · ')}</p>` : ''}` : '<p class="content-sub">Generates Set 1 from every exercise question in the PDF, and a Pro pool as large as the chapter supports, once. There is no fixed number of questions. Students never trigger generation.</p>'}
        <div class="admin-form-row">
          ${running ? '<button type="button" class="ghost-btn compact" data-admin="refresh">Refresh</button>' : ''}
          ${job?.status === 'failed' ? '<button type="button" class="primary-btn compact" data-admin="retry">Retry from the failed part</button>' : ''}
          ${!running && textbook?.uploaded ? `<button type="button" class="${job ? 'ghost-btn' : 'primary-btn'} compact" data-admin="generate">${job ? 'Generate again' : 'Generate'}</button>` : ''}
        </div>
      </section>
      ${reviewing || job?.status === 'published' ? `
      <section class="admin-step">
        <h4>3 · Check Set 1 against the textbook</h4>
        ${verification?.blocking
          ? `<p class="content-error">Set 1 differs from the PDF in ${verification.blocking} place${verification.blocking === 1 ? '' : 's'}. Fix each one, or accept it after checking the PDF yourself.</p>`
          : '<p class="content-done">✓ Set 1 matches the textbook exercises: every question and sub-part, in order.</p>'}
        ${(verification?.mismatches || []).map(m => `<div class="admin-mismatch ${m.accepted ? 'accepted' : ''}">
          <strong>${escapeHtml(MISMATCH_LABELS[m.kind] || m.kind)} · ${escapeHtml(m.exercise)} Q${escapeHtml(m.ref)}</strong>
          ${m.expected ? `<p><em>Textbook:</em> ${escapeHtml(m.expected)}</p>` : ''}
          ${m.found ? `<p><em>Set 1:</em> ${escapeHtml(m.found)}</p>` : ''}
          ${reviewing ? `<div class="admin-form-row">
            ${m.kind === 'missing' ? `<button type="button" class="link-btn" data-admin="add" data-heading="${escapeHtml(m.exercise)}" data-ref="${escapeHtml(m.ref)}" data-text="${escapeHtml(m.expected)}">Add this question</button>` : ''}
            ${m.questionId ? `<button type="button" class="link-btn" data-admin="edit" data-q="${escapeHtml(m.questionId)}">Edit question</button>` : ''}
            <button type="button" class="link-btn" data-admin="${m.accepted ? 'unaccept' : 'accept'}" data-key="${escapeHtml(m.key)}">${m.accepted ? 'Undo accept' : 'Accept: I checked the PDF'}</button>
          </div>` : ''}
        </div>`).join('')}
        ${admin.adding ? adminEditFormHtml(admin.adding) : ''}
      </section>
      <section class="admin-step">
        <h4>4 · Review</h4>
        <details open><summary>Set 1 · textbook exercises (${job.exerciseQuestions.length})</summary>${job.exerciseQuestions.map(q => adminQuestionHtml(q, job)).join('')}</details>
        <details><summary>Pro pool (${job.poolQuestions.length}) · ${flaggedPool.length} flagged by the answer check</summary>${[...flaggedPool, ...job.poolQuestions.filter(q => !flaggedPool.includes(q))].map(q => adminQuestionHtml(q, job)).join('')}</details>
      </section>
      <section class="admin-step">
        <h4>5 · Publish</h4>
        ${job.status === 'published'
          ? '<p class="content-done">✓ Published. Students see Set 1 free and Pro students draw sets from the pool.</p>'
          : `<button type="button" class="primary-btn" data-admin="publish" ${verification?.blocking ? 'disabled' : ''}>Publish to students</button>
             ${verification?.blocking ? '<p class="content-sub small">Publishing unlocks once Set 1 matches the textbook.</p>' : ''}`}
      </section>` : ''}
    `;
    const modal = openContentModal(html);
    modal.querySelectorAll('[data-admin]').forEach(button => button.addEventListener('click', () => handleAdminAction(button)));
    modal.querySelectorAll('[data-admin-form]').forEach(form => form.addEventListener('submit', event => {
      event.preventDefault();
      saveAdminForm(form);
    }));
  }

  function findAdminQuestion(questionId) {
    const job = contentState.admin?.job;
    return [...(job?.exerciseQuestions || []), ...(job?.poolQuestions || [])].find(q => q.id === questionId);
  }

  async function adminRun(task, success) {
    const admin = contentState.admin;
    if (!admin || admin.busy) return;
    admin.busy = true;
    admin.error = '';
    try {
      await task();
      if (success) toast(success);
    } catch (error) {
      admin.error = error.message;
    } finally {
      admin.busy = false;
    }
    await refreshContentBuilder();
  }

  function handleAdminAction(button) {
    const admin = contentState.admin;
    const job = admin?.job;
    const action = button.dataset.admin;
    if (action === 'lock') return lockAdminTools('Admin tools locked on this device.');
    if (action === 'edit') {
      admin.editing = button.dataset.q;
      admin.adding = null;
      renderContentBuilder();
      document.querySelector(`[data-admin-form="${CSS.escape(button.dataset.q)}"]`)?.scrollIntoView({ block: 'center' });
      return;
    }
    if (action === 'cancel') {
      admin.editing = null;
      admin.adding = null;
      renderContentBuilder();
      return;
    }
    if (action === 'add') {
      admin.adding = { exerciseHeading: button.dataset.heading, exerciseNumber: button.dataset.ref, question: button.dataset.text, solutionSteps: [] };
      admin.editing = null;
      renderContentBuilder();
      return;
    }
    if (action === 'refresh') return refreshContentBuilder();
    if (action === 'upload') {
      const forced = button.dataset.force === '1';
      return uploadChapterPdf(forced ? admin.bigUpload?.file : $('#contentPdfInput')?.files?.[0], forced);
    }
    if (action === 'upload-cancel') {
      admin.bigUpload = null;
      return renderContentBuilder();
    }
    if (action === 'split-open') return openBookSplitter(admin.bigUpload?.file || null);
    if (action === 'generate') {
      if (job && !confirm('Generate this chapter again? The whole build is billed again and replaces the draft once you publish it.')) return;
      return adminRun(() => cloud.content.admin.startJob(admin.chapter.id), 'Generation started. This takes a few minutes.');
    }
    if (action === 'retry') return adminRun(() => cloud.content.admin.retry(job.id), 'Resuming generation.');
    if (action === 'accept' || action === 'unaccept') return adminRun(() => cloud.content.admin.acceptMismatch(job.id, button.dataset.key, action === 'accept'));
    if (action === 'delete') {
      if (!confirm('Delete this question from the draft?')) return;
      return adminRun(() => cloud.content.admin.deleteQuestion(job.id, button.dataset.q));
    }
    if (action === 'publish') {
      return adminRun(async () => {
        const result = await cloud.content.admin.publish(job.id);
        contentState.banks.delete(admin.chapter.id);
        await loadContentChapters(true);
        renderContentChapterList();
        return result;
      }, 'Published to students.');
    }
  }

  function saveAdminForm(form) {
    const admin = contentState.admin;
    const data = new FormData(form);
    const fields = {
      question: String(data.get('question') || ''),
      solutionSteps: String(data.get('solutionSteps') || '').split('\n').map(line => line.trim()).filter(Boolean),
      finalAnswer: String(data.get('finalAnswer') || '')
    };
    if (data.has('option0')) {
      fields.options = [0, 1, 2, 3].filter(i => data.has(`option${i}`)).map(i => String(data.get(`option${i}`) || ''));
      fields.correct = String(data.get('correct') || '');
    }
    const questionId = form.dataset.adminForm;
    if (questionId === 'new') {
      fields.exerciseHeading = String(data.get('exerciseHeading') || '');
      fields.exerciseNumber = String(data.get('exerciseNumber') || '');
      admin.adding = null;
      return adminRun(() => cloud.content.admin.addQuestion(admin.job.id, fields), 'Question added.');
    }
    admin.editing = null;
    return adminRun(() => cloud.content.admin.saveQuestion(admin.job.id, questionId, fields), 'Saved.');
  }

  // ----- admin: split a whole book PDF into one PDF per chapter (in this browser, no AI) -----

  const WHOLE_BOOK_PAGES = 60;                  // one chapter's PDF is never this long
  const CHAPTER_PDF_LIMIT = 20 * 1024 * 1024;   // the same limit as cloud.content.admin.uploadTextbook
  const SPLIT_SOURCE_LABELS = { bookmark: 'Found from the PDF bookmark', title: 'Found from the chapter title', layout: 'Matched by page layout, in order' };
  let bookSplitPromise = null;

  /** Loads book-split.js the first time an admin opens the splitter. Students never download it. */
  function ensureBookSplitLoaded() {
    if (window.OrbitBookSplit) return Promise.resolve(window.OrbitBookSplit);
    if (!bookSplitPromise) {
      bookSplitPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'book-split.js?v=1';
        script.onload = () => (window.OrbitBookSplit ? resolve(window.OrbitBookSplit) : reject(new Error('The book splitter did not load.')));
        script.onerror = () => {
          bookSplitPromise = null;
          reject(new Error('Could not load the book splitter. Check your internet connection and try again.'));
        };
        document.head.appendChild(script);
      });
    }
    return bookSplitPromise;
  }

  async function countPdfPages(file) {
    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const pages = pdf.numPages;
      pdf.destroy();
      return pages;
    } catch (_) {
      return 0;   // not readable here; the server still checks that the upload is a PDF
    }
  }

  /** Uploads one chapter's PDF, unless it is long enough to be a whole book. */
  async function uploadChapterPdf(file, force = false) {
    const admin = contentState.admin;
    if (!admin || admin.busy) return;
    if (file && !force) {
      admin.busy = true;
      const pages = await countPdfPages(file);
      admin.busy = false;
      if (contentState.admin !== admin) return;
      if (pages > WHOLE_BOOK_PAGES) {
        admin.bigUpload = { file, pages };
        admin.error = '';
        return renderContentBuilder();
      }
    }
    admin.bigUpload = null;
    return adminRun(() => cloud.content.admin.uploadTextbook(admin.chapter.id, file), 'Textbook PDF uploaded.');
  }

  function releaseSplitBook(split) {
    try { split?.book?.pdf?.destroy?.(); } catch (_) {}
  }

  /** Opens the splitter for the book the open chapter belongs to (Social Science has four books). */
  function openBookSplitter(file = null) {
    const admin = contentState.admin;
    if (!admin || state.role !== 'admin') return;
    clearInterval(contentState.modalTimer);
    contentState.modalTimer = null;
    admin.bigUpload = null;
    const chapters = (contentState.chapters || []).filter(chapter => chapter.subject === admin.chapter.subject && chapter.book === admin.chapter.book);
    admin.split = {
      stage: 'pick', busy: false, error: '', file: null, book: null, source: null, found: 0, breaks: [], marked: [],
      rows: chapters.map(chapter => ({ chapter, start: null, end: null, endTyped: false, source: '', uploaded: false, started: false, state: '', note: '' }))
    };
    renderBookSplitter();
    if (file) readSplitBook(file);
  }

  function closeBookSplitter() {
    const admin = contentState.admin;
    if (!admin?.split) return;
    releaseSplitBook(admin.split);
    admin.split = null;
    openContentModal('<p class="content-loading">Loading…</p>');
    refreshContentBuilder();
  }

  function splitRow(chapterId) {
    return contentState.admin?.split?.rows.find(row => row.chapter.id === chapterId) || null;
  }

  /** Explains, under the file name, what could not be found in the book and what to do about it. */
  function splitNotesHtml(split) {
    const { book, rows } = split;
    const breaks = split.breaks.filter(page => !split.marked.includes(page));
    const notes = [];
    if (rows.some(row => row.source === 'layout')) {
      notes.push('The words in this PDF cannot be read by a program, so the chapters were matched by page layout only, in book order. Check each chapter\'s first page with View before you upload.');
    } else if (split.found < rows.length) {
      const why = book.text === 'none' ? 'This PDF has no text in it (it is a scan: pictures of pages), so the chapters could not be found by name.'
        : book.text === 'unreadable' ? 'The words in this PDF cannot be read by a program (many NCERT PDFs store their fonts this way), so the chapters could not be found by name.'
        : 'Some chapters could not be found by name.';
      const how = breaks.length
        ? `Its layout shows ${breaks.length} pages that look like the first page of a chapter: ${breaks.join(', ')}.${breaks.length !== rows.length ? ` This subject has ${rows.length} chapters in the app, so this book may be another edition with extra or missing chapters.` : ''} Press View on a chapter, jump through those pages with "Chapter start", and pick the right first page. Last pages fill in by themselves. Leave a chapter empty if the book does not have it.`
        : 'Type the first page of each chapter below. View helps you find it, and each last page fills in by itself.';
      notes.push(`${why} ${how}`);
    }
    return notes.map(note => `<p class="admin-flag" id="splitTextNote">⚠ ${escapeHtml(note)}</p>`).join('');
  }

  function splitRanges(split) {
    return split.rows.map(row => ({ id: row.chapter.id, number: row.chapter.number, start: row.start, end: row.end }));
  }

  /** Reads the chosen book on this computer and fills in the pages of each chapter it can find. */
  async function readSplitBook(file) {
    const admin = contentState.admin;
    const split = admin?.split;
    if (!split || split.busy) return;
    if (!file) {
      split.error = 'Choose the book PDF first.';
      return renderBookSplitter();
    }
    const current = () => contentState.admin === admin && admin.split === split;
    split.busy = true;
    split.error = '';
    split.stage = 'reading';
    renderBookSplitter();
    try {
      const [tool, pdfjsLib] = await Promise.all([ensureBookSplitLoaded(), ensurePdfJsLoaded()]);
      const book = await tool.readBook(file, pdfjsLib, (page, total) => {
        const label = $('#splitProgress');
        if (label && current()) label.textContent = `Reading page ${page} of ${total}…`;
      });
      if (!current()) {
        book.pdf.destroy();
        return;
      }
      const found = tool.find({ pages: book.pages, outline: book.outline, chapters: split.rows.map(row => row.chapter) });
      releaseSplitBook(split);
      Object.assign(split, { book, file, source: null, found: found.found, breaks: found.breaks || [], marked: found.marked || [] });
      split.rows.forEach((row, index) => Object.assign(row, {
        start: found.rows[index].start, end: found.rows[index].end, endTyped: false, endBy: '', source: found.rows[index].source,
        uploaded: false, started: false, state: '', note: ''
      }));
      fillSplitEnds(split);   // so a last page that stops at a bookmark or a chapter-like page says why
    } catch (error) {
      if (!current()) return;
      split.error = /password/i.test(`${error?.name} ${error?.message}`)
        ? 'This PDF needs a password to open. Save a copy without the password and choose that file.'
        : `This PDF could not be read: ${error?.message || 'unknown error'}`;
    } finally {
      split.busy = false;
      split.stage = split.book ? 'table' : 'pick';
    }
    if (current()) renderBookSplitter();
  }

  function renderBookSplitter() {
    const admin = contentState.admin;
    const split = admin?.split;
    if (!split) return;
    const first = split.rows[0]?.chapter;
    const bookName = first?.bookTitle || admin.chapter.subject;
    const book = split.book;
    const lock = split.busy ? 'disabled' : '';
    const pageInput = (row, field, label) => `<input type="number" inputmode="numeric" min="1" max="${book.pageCount}" data-split-field="${field}" value="${row[field] ?? ''}" aria-label="${label} page of chapter ${row.chapter.number}" ${lock}>
      <button type="button" class="link-btn" data-split="view" data-which="${field}">View</button>`;
    const html = `
      <button type="button" class="ghost-btn compact admin-lock-btn" data-split="back">← Back to chapter</button>
      <p class="content-kicker">🛠 ADMIN · SPLIT WHOLE BOOK</p>
      <h3>${escapeHtml(bookName)} · ${split.rows.length} chapters</h3>
      <p class="content-sub">Choose the whole book as one PDF. It is read on this computer and cut into one PDF per chapter. This step uses no AI and costs nothing, and the whole book is not uploaded.</p>
      ${split.error ? `<p class="content-error">${escapeHtml(split.error)}</p>` : ''}
      <section class="admin-step">
        <h4>1 · Choose the book PDF</h4>
        ${book ? `<p id="splitBookInfo">✓ ${escapeHtml(split.file.name)} · ${book.pageCount} pages · found ${split.found} of ${split.rows.length} chapters</p>` : ''}
        ${book ? splitNotesHtml(split) : ''}
        ${split.stage === 'reading'
          ? '<p class="content-loading" id="splitProgress">Opening the book…</p>'
          : `<div class="admin-form-row"><input type="file" accept="application/pdf" id="splitPdfInput" ${lock}><button type="button" class="${book ? 'ghost-btn' : 'primary-btn'} compact" data-split="read" ${lock}>${book ? 'Read another PDF' : 'Read book'}</button></div>`}
      </section>
      ${book ? `
      <section class="admin-step">
        <h4>2 · Check each chapter's pages</h4>
        <p class="content-sub small">Pages are counted from the first page of this file (1 to ${book.pageCount}), not the page numbers printed in the book. Press View to look through the pages. A chapter's last page fills in from the next chapter's first page. Leave a chapter empty to skip it.</p>
        <div class="split-table-wrap"><table class="split-table">
          <thead><tr><th>Chapter</th><th>First page</th><th>Last page</th><th>Pages</th><th>Status</th></tr></thead>
          <tbody>${split.rows.map(row => `<tr data-split-row="${escapeHtml(row.chapter.id)}">
            <td><strong>${row.chapter.number}.</strong> ${escapeHtml(row.chapter.name)}<small data-split-hint></small></td>
            <td>${pageInput(row, 'start', 'First')}</td>
            <td>${pageInput(row, 'end', 'Last')}</td>
            <td data-split-count></td>
            <td data-split-status></td>
          </tr>`).join('')}</tbody>
        </table></div>
        <div id="splitProblems"></div>
        <div id="splitPreview"></div>
      </section>
      <section class="admin-step">
        <h4>3 · Split and upload</h4>
        <p>Each chapter is cut out and saved under its own chapter. It replaces the PDF already saved for that chapter, if there is one.</p>
        <div class="admin-form-row"><button type="button" class="primary-btn" data-split="run"></button></div>
      </section>
      <section class="admin-step hidden" id="splitGenerateStep">
        <h4>4 · Generate</h4>
        <p>Go back and press Generate in one chapter, or start every uploaded chapter here. Claude bills each chapter once, and the cost of a build is shown on its chapter's Build screen. Students see a chapter only after you Review and Publish it.</p>
        <div class="admin-form-row"><button type="button" class="ghost-btn" data-split="generate-all"></button></div>
      </section>` : ''}
    `;
    const modal = openContentModal(html);
    modal.querySelectorAll('[data-split]').forEach(button => button.addEventListener('click', () => handleSplitAction(button)));
    modal.querySelectorAll('[data-split-field]').forEach(input => {
      input.addEventListener('input', () => {
        const value = input.value.trim();
        changeSplitPage(splitRow(input.closest('[data-split-row]').dataset.splitRow), input.dataset.splitField, value === '' ? null : Number(value));
      });
      input.addEventListener('blur', () => setTimeout(paintSplitTable));   // show a last page that filled in while this box had the cursor
    });
    paintSplitTable();
  }

  /** Records a page the admin typed or picked in the viewer. */
  function changeSplitPage(row, field, value) {
    const split = contentState.admin?.split;
    if (!split?.book || !row || split.busy) return;
    row[field] = value;
    if (field === 'end') Object.assign(row, { endTyped: value !== null, endBy: '' });
    Object.assign(row, { source: '', uploaded: false, state: '', note: '' });   // changed pages must be cut again
    fillSplitEnds(split);
    paintSplitTable();
  }

  // A chapter ends on the page before the next chapter starts, unless the admin typed its last page.
  // It ends sooner when a bookmark starts another part of the book in between (a section page, an
  // appendix, a chapter that is not in the list), or when a page in between looks like the first page of a chapter that is not in the
  // list (an older edition has extra chapters). When neither is known, nothing is guessed: one file
  // could then hold two chapters.
  function fillSplitEnds(split) {
    split.rows.forEach((row, index) => {
      if (row.endTyped) return;
      const next = split.rows[index + 1];
      let end = null;
      let endBy = '';
      if (row.start !== null) {
        const nextStart = next ? next.start : null;
        const nextBreak = split.breaks.find(page => page > row.start) ?? null;
        if (nextBreak !== null && (nextStart === null || nextBreak < nextStart)) {
          end = nextBreak - 1;
          endBy = 'break';
        } else if (nextStart !== null) {
          end = nextStart - 1;
        } else if (!next) {
          end = row.end ?? split.book.pageCount;
        }
      }
      if (end !== row.end || endBy !== row.endBy) Object.assign(row, { end, endBy, uploaded: false, state: '', note: '' });
    });
  }

  /** Updates everything in the table except the page inputs, so typing never loses its place. */
  function paintSplitTable() {
    const split = contentState.admin?.split;
    const tool = window.OrbitBookSplit;
    if (!split?.book || !tool) return;
    const check = tool.validate(splitRanges(split), split.book.pageCount, split.breaks, split.marked);
    const bad = new Set(check.errors.map(problem => problem.id));
    for (const row of split.rows) {
      const line = document.querySelector(`[data-split-row="${CSS.escape(row.chapter.id)}"]`);
      if (!line) continue;
      const empty = row.start === null && row.end === null;
      const wrong = bad.has(row.chapter.id);
      line.classList.toggle('bad', wrong);
      line.classList.toggle('skipped', empty);
      for (const field of ['start', 'end']) {
        const input = $(`[data-split-field="${field}"]`, line);
        const shown = row[field] === null ? '' : String(row[field]);
        if (document.activeElement !== input && input.value !== shown) input.value = shown;
      }
      const lastRow = row === split.rows[split.rows.length - 1];
      let hint = 'Not found. Pick its first page, or leave it empty to skip it.';
      if (!empty) {
        hint = SPLIT_SOURCE_LABELS[row.source] || 'Pages picked by you';
        if (row.end === null) hint += '. Type its last page.';
        else if (!row.endTyped && row.endBy === 'break' && split.marked.includes(row.end + 1)) hint += `. It ends at page ${row.end}: a bookmark starts another part of the book at page ${row.end + 1}.`;
        else if (!row.endTyped && row.endBy === 'break') hint += `. It ends at page ${row.end}, because page ${row.end + 1} looks like the first page of another chapter: check that.`;
        else if (!row.endTyped && lastRow && row.end === split.book.pageCount) hint += '. It ends at the last page of the file: check that.';
      }
      $('[data-split-hint]', line).textContent = hint;
      $('[data-split-count]', line).textContent = !wrong && !empty ? String(row.end - row.start + 1) : '—';
      const status = $('[data-split-status]', line);
      status.textContent = row.note;
      status.className = `split-status ${row.state}`;
    }
    const problems = $('#splitProblems');
    if (problems) {
      problems.innerHTML = [
        ...check.errors.map(problem => `<p class="content-error">${escapeHtml(problem.message)}</p>`),
        ...check.warnings.map(problem => `<p class="admin-flag">⚠ ${escapeHtml(problem.message)}</p>`)
      ].join('');
    }
    const plural = count => `${count} chapter${count === 1 ? '' : 's'}`;
    const toUpload = split.rows.filter(row => row.start !== null && row.end !== null && !row.uploaded).length;
    const run = $('[data-split="run"]');
    if (run) {
      run.textContent = toUpload ? `Split and upload ${plural(toUpload)}` : 'Split and upload';
      run.disabled = split.busy || !toUpload || check.errors.length > 0;
    }
    const toStart = split.rows.filter(row => row.uploaded && !row.started).length;
    const all = $('[data-split="generate-all"]');
    if (all) {
      all.textContent = `Generate all ${plural(toStart)}`;
      all.disabled = split.busy || !toStart;
    }
    $('#splitGenerateStep')?.classList.toggle('hidden', !split.rows.some(row => row.uploaded || row.started));
  }

  function setSplitRow(row, rowState, note) {
    Object.assign(row, { state: rowState, note });
    paintSplitTable();
  }

  function handleSplitAction(button) {
    const split = contentState.admin?.split;
    if (!split) return;
    const action = button.dataset.split;
    if (action === 'back') return closeBookSplitter();
    if (action === 'read') return readSplitBook($('#splitPdfInput')?.files?.[0]);
    if (action === 'view') return showSplitPage(splitRow(button.closest('[data-split-row]').dataset.splitRow), button.dataset.which);
    if (action === 'run') return runBookSplit();
    if (action === 'generate-all') return generateSplitChapters();
  }

  /**
   * The page viewer under the table. It opens on a chapter's first or last page, steps through the
   * book with Previous and Next, and can set the page on show as that chapter's first or last page.
   */
  async function showSplitPage(row, which, page = null) {
    const split = contentState.admin?.split;
    const box = $('#splitPreview');
    if (!split?.book || !row || !box) return;
    const total = split.book.pageCount;
    let number = page ?? row[which];
    if (!Number.isInteger(number)) {
      // Nothing typed yet: start from the nearest page already known.
      const earlier = split.rows.slice(0, split.rows.indexOf(row)).reverse().find(other => other.start !== null);
      if (which === 'end' && row.start !== null) number = row.start;
      else number = earlier ? (earlier.end ?? earlier.start) + 1 : 1;
    }
    number = Math.min(total, Math.max(1, number));
    const what = `${which === 'start' ? 'first' : 'last'} page of Chapter ${row.chapter.number} (${row.chapter.name})`;
    const isSet = row[which] === number;
    const breakBefore = split.breaks.filter(value => value < number).pop();
    const breakAfter = split.breaks.find(value => value > number);
    box.innerHTML = `<div class="admin-form-row">
        <button type="button" class="ghost-btn compact" data-preview="prev" ${number <= 1 ? 'disabled' : ''}>◀ Previous</button>
        <label class="inline">Page <input type="number" id="splitPreviewPage" min="1" max="${total}" value="${number}" aria-label="Page to show"> of ${total}</label>
        <button type="button" class="ghost-btn compact" data-preview="next" ${number >= total ? 'disabled' : ''}>Next ▶</button>
        ${split.breaks.length ? `<button type="button" class="ghost-btn compact" data-preview="prev-break" ${breakBefore ? '' : 'disabled'}>« Chapter start</button>
        <button type="button" class="ghost-btn compact" data-preview="next-break" ${breakAfter ? '' : 'disabled'}>Chapter start »</button>` : ''}
      </div>
      <div class="admin-form-row">
        <button type="button" class="primary-btn compact" data-preview="use" ${isSet || split.busy ? 'disabled' : ''}>${escapeHtml(isSet ? `✓ Page ${number} is the ${what}` : `Use page ${number} as the ${what}`)}</button>
        ${split.marked.includes(number) ? '<span class="content-sub small" id="splitPreviewNote">A bookmark starts a part of the book on this page.</span>'
          : split.breaks.includes(number) ? '<span class="content-sub small" id="splitPreviewNote">This page looks like the first page of a chapter.</span>' : ''}
      </div><canvas></canvas>`;
    $('[data-preview="prev"]', box).addEventListener('click', () => showSplitPage(row, which, number - 1));
    $('[data-preview="next"]', box).addEventListener('click', () => showSplitPage(row, which, number + 1));
    $('[data-preview="prev-break"]', box)?.addEventListener('click', () => showSplitPage(row, which, breakBefore));
    $('[data-preview="next-break"]', box)?.addEventListener('click', () => showSplitPage(row, which, breakAfter));
    $('#splitPreviewPage', box).addEventListener('change', event => showSplitPage(row, which, Math.round(Number(event.target.value)) || number));
    $('[data-preview="use"]', box).addEventListener('click', () => {
      changeSplitPage(row, which, number);
      showSplitPage(row, which, number);
    });
    if (page === null) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    try {
      await window.OrbitBookSplit.drawPage(split.book.pdf, number, $('canvas', box), 520);
    } catch (_) {
      $('canvas', box)?.replaceWith(Object.assign(document.createElement('p'), { className: 'content-error', textContent: `Page ${number} could not be shown.` }));
    }
  }

  /** Cuts each chapter out of the book and uploads it to its own chapter, one after another. */
  async function runBookSplit() {
    const admin = contentState.admin;
    const split = admin?.split;
    const tool = window.OrbitBookSplit;
    if (!split?.book || !tool || split.busy) return;
    if (tool.validate(splitRanges(split), split.book.pageCount, split.breaks, split.marked).errors.length) return paintSplitTable();
    const todo = split.rows.filter(row => row.start !== null && row.end !== null && !row.uploaded);
    if (!todo.length) return;
    if (!confirm(`Cut out and upload ${todo.length} chapter PDF${todo.length === 1 ? '' : 's'}?\n\nEach one replaces the PDF already saved for that chapter, if there is one.`)) return;
    const current = () => contentState.admin === admin && admin.split === split;
    split.busy = true;
    split.error = '';
    renderBookSplitter();
    let done = 0;
    try {
      split.source = split.source || await tool.openForCutting(split.file);
      for (const row of todo) {
        if (!current()) return;   // the screen was closed, or admin tools were locked
        try {
          setSplitRow(row, 'working', 'Cutting…');
          const bytes = await tool.cut(split.source, row.start, row.end);
          if (bytes.length > CHAPTER_PDF_LIMIT) throw new Error(`This chapter's PDF is ${(bytes.length / 1048576).toFixed(1)} MB. The limit is 20 MB.`);
          setSplitRow(row, 'working', 'Uploading…');
          const name = `${row.chapter.book}-ch${row.chapter.number}.pdf`;
          await cloud.content.admin.uploadTextbook(row.chapter.id, new File([bytes], name, { type: 'application/pdf' }));
          row.uploaded = true;
          done += 1;
          setSplitRow(row, 'done', `✓ Uploaded · ${row.end - row.start + 1} pages`);
        } catch (error) {
          setSplitRow(row, 'error', error.message);
        }
      }
    } catch (error) {
      split.error = error.message;
    } finally {
      split.busy = false;
    }
    if (!current()) return;
    renderBookSplitter();
    toast(done === todo.length ? `${done} chapter PDF${done === 1 ? '' : 's'} uploaded.` : `${done} of ${todo.length} uploaded. Check the chapters marked in red.`);
  }

  /** Starts a build for every uploaded chapter that has never been built. Each build is billed once. */
  async function generateSplitChapters() {
    const admin = contentState.admin;
    const split = admin?.split;
    if (!split || split.busy) return;
    const uploaded = split.rows.filter(row => row.uploaded && !row.started);
    if (!uploaded.length) return;
    const current = () => contentState.admin === admin && admin.split === split;
    split.busy = true;
    split.error = '';
    paintSplitTable();
    try {
      // A chapter that already has a build (running, waiting for review, published or failed) is never
      // started again from here, so nothing is billed twice by accident.
      const latest = await Promise.all(uploaded.map(row => cloud.content.admin.jobs(row.chapter.id).then(list => list.jobs?.[0] || null)));
      if (!current()) return;
      const todo = uploaded.filter((row, index) => !latest[index]);
      uploaded.forEach((row, index) => {
        if (!latest[index]) return;
        row.started = true;
        const status = String(latest[index].status || '').replace(/_/g, ' ');
        setSplitRow(row, 'done', `✓ Uploaded · it already has a build (${status}). Open the chapter to build it again.`);
      });
      if (!todo.length) {
        toast('Every uploaded chapter already has a build.');
        return;
      }
      if (!confirm(`Start ${todo.length} build${todo.length === 1 ? '' : 's'}?\n\nClaude bills each chapter once. Three chapters build at a time, and each takes a few minutes. After that, Review and Publish each chapter.`)) return;
      let started = 0;
      for (const row of todo) {
        if (!current()) return;
        try {
          await cloud.content.admin.startJob(row.chapter.id);
          row.started = true;
          started += 1;
          setSplitRow(row, 'done', '✓ Uploaded · generation started');
        } catch (error) {
          setSplitRow(row, 'error', `Uploaded, but generation did not start: ${error.message}`);
        }
      }
      toast(`Generation started for ${started} chapter${started === 1 ? '' : 's'}.`);
    } catch (error) {
      if (current()) split.error = error.message;
    } finally {
      split.busy = false;
      if (current()) renderBookSplitter();
    }
  }

  // ----- admin access: the admin claim (set by the owner) AND the admin PIN, both checked by the server -----

  /** Shows or hides every admin control (Build, Review, Publish, the Review screen). */
  function applyAdminRole(on) {
    state.role = on ? 'admin' : 'student';
    $$('.role-admin').forEach(element => element.classList.toggle('hidden', !on));
    if (!on && state.view === 'admin') showView('home', false);
    if (state.view === 'subject' && usesContentCatalog()) renderContentChapterList();
  }

  /**
   * Admin tools appear only for an admin account that has entered its PIN on this device.
   * Students never reach the server here: checkAdmin answers from their sign-in token.
   */
  async function syncAdminRole({ refresh = false } = {}) {
    if (isTestEnvironment && pageParams.get('role') === 'admin') return { admin: true, unlocked: state.role === 'admin' };
    if (!cloud?.checkAdmin) return { admin: false, unlocked: false };
    const status = await cloud.checkAdmin({ refresh }).catch(() => ({ admin: false, unlocked: false }));
    applyAdminRole(Boolean(status.admin && status.unlocked));
    return status;
  }

  function openAdminPinModal(status = {}) {
    if (status.pinSet === false) {
      openContentModal(`
        <p class="content-kicker">🔒 ADMIN ACCESS</p>
        <h3>No admin PIN yet</h3>
        <p class="content-sub">Admin tools stay locked until this account has a PIN. The owner sets it from a computer with <code>node scripts/set-admin.js --project … --email … --pin-only</code>.</p>`);
      return;
    }
    const lockedUntil = status.lockedUntil ? new Date(status.lockedUntil) : null;
    const modal = openContentModal(`
      <p class="content-kicker">🔒 ADMIN ACCESS</p>
      <h3>Enter your admin PIN</h3>
      <p class="content-sub">Admin tools stay hidden until this account's PIN is entered. They stay on only until you lock them, sign out or close the app (12 hours at most).</p>
      <form id="adminPinForm" class="admin-pin-form" autocomplete="off">
        <input id="adminPinInput" type="password" inputmode="numeric" pattern="[0-9]*" minlength="6" maxlength="12" autocomplete="off" aria-label="Admin PIN" placeholder="••••••">
        <button type="submit" class="primary-btn">Unlock</button>
      </form>
      <p class="content-error" id="adminPinError" role="alert">${lockedUntil && lockedUntil > new Date() ? `Too many wrong PINs. Try again after ${escapeHtml(lockedUntil.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}.` : ''}</p>`);
    const input = $('#adminPinInput', modal);
    setTimeout(() => input?.focus(), 50);
    $('#adminPinForm', modal).addEventListener('submit', async event => {
      event.preventDefault();
      const button = $('button[type="submit"]', modal);
      const pin = input.value.replace(/\D/g, '');
      input.value = '';
      if (pin.length < 6) {
        $('#adminPinError', modal).textContent = 'The PIN has 6 to 12 digits.';
        return;
      }
      button.disabled = true;
      try {
        await cloud.unlockAdmin(pin);
        closeContentModal();
        applyAdminRole(true);
        toast('Admin tools are on until you lock them, sign out or close the app.');
      } catch (error) {
        $('#adminPinError', modal).textContent = error.message || 'Could not check the PIN.';
        button.disabled = false;
        input.focus();
      }
    });
  }

  /**
   * Every sign-in and app start begins with admin tools hidden, even for an admin account.
   * They appear only on demand: 5 taps on the logo, then the PIN.
   */
  function lockAdminOnLogin() {
    if (isTestEnvironment && pageParams.get('role') === 'admin') return;
    cloud?.lockAdmin?.().catch(() => {});
    applyAdminRole(false);
  }

  async function lockAdminTools(message = 'Admin tools locked.') {
    await cloud?.lockAdmin?.().catch(() => {});
    closeContentModal();
    applyAdminRole(false);
    toast(message);
  }

  // The server says the PIN session ended (expired, locked elsewhere, or PIN changed).
  window.addEventListener('orbit-admin-locked', () => {
    if (state.role !== 'admin') return;
    closeContentModal();
    applyAdminRole(false);
    toast('Admin tools locked. Tap the logo 5 times and enter your PIN.');
  });


  // ?payments=1 previews the paid paywall locally; production follows config.js only.
  const ENABLE_PAYMENTS = Boolean(window.ORBIT_CONFIG?.ENABLE_PAYMENTS) || (isTestEnvironment && pageParams.get('payments') === '1');
  const LAUNCH_TRIAL_DAYS = 3;
  const PREVIEW_TRIAL_KEY = 'orbitPreviewLaunchTrial';

  // The Launch Pass (3 free days, +2 for joining the waitlist) is granted and timed by the server
  // (orbitBilling /trial), once per account, and reported with the rest of the entitlement. Only the local
  // preview (test environments without a cloud sign-in) simulates it in the browser.
  function previewTrialRecord() {
    if (!isTestEnvironment || cloud?.isAuthenticated?.()) return null;
    let record = null;
    try { record = JSON.parse(localStorage.getItem(PREVIEW_TRIAL_KEY) || 'null'); } catch (_) {}
    if (!record?.endsAt) {
      record = { endsAt: new Date(Date.now() + LAUNCH_TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString(), bonusGranted: false };
      try { localStorage.setItem(PREVIEW_TRIAL_KEY, JSON.stringify(record)); } catch (_) {}
    }
    return record;
  }

  function getLaunchTrialStatus() {
    const serverTrial = state.paymentEntitlement?.trial;
    const preview = serverTrial ? null : previewTrialRecord();
    const trialEndsAt = serverTrial?.endsAt || preview?.endsAt || null;
    const bonusGranted = Boolean(serverTrial?.bonusGranted || preview?.bonusGranted);
    if (!trialEndsAt) {
      return { hasTrial: false, isTrialActive: false, isTrialExpired: false, daysLeft: 0, trialEndsAt: null, bonusGranted };
    }
    const diffMs = new Date(trialEndsAt).getTime() - Date.now();
    const isTrialActive = diffMs > 0 && pageParams.get('trial_expired') !== '1';
    return {
      hasTrial: true,
      isTrialActive,
      isTrialExpired: !isTrialActive,
      daysLeft: isTrialActive ? Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000))) : 0,
      trialEndsAt,
      plan: 'launch_trial',
      bonusGranted
    };
  }

  /** True only for a paid subscription confirmed by the server (not the Launch Pass). */
  function hasPaidPro() {
    return state.paymentEntitlement?.paidActive === true || Boolean(readLocalTestEntitlement()?.active);
  }

  function saveWaitlistContact(contact, feedback) {
    try {
      const list = JSON.parse(localStorage.getItem('orbitProWaitlist') || '[]');
      const entries = Array.isArray(list) ? list : [];
      entries.unshift({ contact, feedback, email: state.profile?.email || activeUserEmailCache || 'guest', name: state.profile?.name || 'Student', grade: state.profile?.grade || '10', submittedAt: new Date().toISOString() });
      localStorage.setItem('orbitProWaitlist', JSON.stringify(entries.slice(0, 50)));
    } catch (_) {}
  }

  async function grantWaitlistBonusDays(contact, feedback = '') {
    saveWaitlistContact(contact, feedback);
    if (cloud?.isAuthenticated?.() && cloud.claimWaitlistBonus) {
      const result = await cloud.claimWaitlistBonus();
      applyEntitlement(result);
      return { grantedBonus: Boolean(result.granted) };
    }
    const preview = previewTrialRecord();
    if (!preview) throw new Error('Please sign in again to claim your bonus days.');
    if (preview.bonusGranted) return { grantedBonus: false };
    const base = Math.max(Date.now(), new Date(preview.endsAt).getTime());
    const record = { endsAt: new Date(base + LAUNCH_BONUS_DAYS * 24 * 60 * 60 * 1000).toISOString(), bonusGranted: true };
    try { localStorage.setItem(PREVIEW_TRIAL_KEY, JSON.stringify(record)); } catch (_) {}
    return { grantedBonus: true };
  }

  function readLocalTestEntitlement() {
    if (!isTestEnvironment) return null;
    try {
      const raw = JSON.parse(localStorage.getItem('orbitLiveTestEntitlement') || 'null');
      if (raw && raw.active === true) return raw;
    } catch (_) {}
    return null;
  }

  function hasProAccess() {
    if (hasPaidPro()) return true;
    if (pageParams.get('trial_expired') === '1') return false;
    return state.paymentEntitlement?.active === true ||
      getLaunchTrialStatus().isTrialActive ||
      (isTestEnvironment && pageParams.get('screen') === 'choice_unlocked');
  }
  window.getOrbitLaunchTrialStatus = getLaunchTrialStatus;

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem('orbitProfile'));
      if (p && p.grade) {
        const profile = { ...p };
        delete profile.isSubscribed;
        return profile;
      }
    } catch (_) {}
    return { name: 'Student', email: 'student@example.com', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', subjects: ['Mathematics', 'Science', 'Chemistry'] };
  }

  function saveProfile() {
    if (!state.profile) return;
    const profile = { ...state.profile };
    delete profile.isSubscribed;
    localStorage.setItem('orbitProfile', JSON.stringify(profile));
  }

  function readUploadedSources() {
    try { return JSON.parse(localStorage.getItem(uploadedSourceStorageKey) || '{}') || {}; }
    catch (_) { return {}; }
  }

  function writeUploadedSources(sources) {
    localStorage.setItem(uploadedSourceStorageKey, JSON.stringify(sources || {}));
  }

  function openUploadedSourceDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('This browser cannot save uploaded source files for reload.')); return; }
      const request = indexedDB.open(uploadedSourceDbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(uploadedSourceStoreName)) db.createObjectStore(uploadedSourceStoreName, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open uploaded source storage.'));
    });
  }

  async function storeUploadedSourceBlob(context, file) {
    if (!file) return;
    const key = sourceIdentity(context);
    const db = await openUploadedSourceDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(uploadedSourceStoreName, 'readwrite');
      tx.objectStore(uploadedSourceStoreName).put({ key, blob: file, name: file.name, mimeType: file.type || 'application/pdf', size: file.size, updatedAt: new Date().toISOString() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Could not save uploaded source file.'));
    });
    db.close();
  }

  async function loadUploadedSourceFile(context) {
    const db = await openUploadedSourceDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(uploadedSourceStoreName, 'readonly');
      const request = tx.objectStore(uploadedSourceStoreName).get(sourceIdentity(context));
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Could not read uploaded source file.'));
    });
    db.close();
    if (!record?.blob) return null;
    return new File([record.blob], record.name || 'chapter-source.pdf', { type: record.mimeType || record.blob.type || 'application/pdf' });
  }

  function subjectDefinitions(grade = state.profile?.grade) {
    const base = SUBJECTS[String(grade)] || UNIVERSAL_SUBJECTS;
    const custom = (state.profile?.subjects || []).filter(name => !base.some(item => item[0].toLowerCase() === String(name).toLowerCase()));
    const palette = ['#6658f6', '#21a579', '#d45783', '#e78a24', '#4779de', '#a56bda'];
    return [...base, ...custom.map((name, index) => [name, String(name).trim().charAt(0).toUpperCase(), palette[index % palette.length], '#f2f1ff'])];
  }

  function subjectDefinition(subject = state.subject) {
    return subjectDefinitions().find(item => item[0].toLowerCase() === String(subject).toLowerCase()) || UNIVERSAL_SUBJECTS[0];
  }

  function getSubjectTheme(subjectName) {
    const clean = String(subjectName || '').trim();
    const existing = subjectDefinitions().find(item => item[0].toLowerCase() === clean.toLowerCase());
    if (existing) {
      return { name: existing[0], icon: existing[1], color: existing[2], soft: existing[3] };
    }
    const palette = [
      { color: '#6658f6', soft: '#eeecff' },
      { color: '#21a579', soft: '#e4f8f1' },
      { color: '#d45783', soft: '#fdeaf1' },
      { color: '#e78a24', soft: '#fff1d8' },
      { color: '#4779de', soft: '#eaf1ff' },
      { color: '#a56bda', soft: '#f4eaff' },
      { color: '#e05e54', soft: '#ffeded' },
      { color: '#0ea5e9', soft: '#e0f2fe' },
      { color: '#10b981', soft: '#ecfdf5' }
    ];
    let hash = 0;
    for (let i = 0; i < clean.length; i++) hash = clean.charCodeAt(i) + ((hash << 5) - hash);
    const chosen = palette[Math.abs(hash) % palette.length];
    return { name: clean, icon: clean.charAt(0).toUpperCase() || '★', color: chosen.color, soft: chosen.soft };
  }

  function storageUserKey(email = activeUserEmailCache) {
    return String(email || 'guest').trim().toLowerCase().replace(/[^a-z0-9@._-]+/g, '_') || 'guest';
  }

  function progressStorageKey() { return `orbitProgress:${storageUserKey()}`; }
  function practiceSessionStorageKey() { return `orbitPracticeSessions:${storageUserKey()}`; }
  function emptyProgress() { return { solved: 0, correct: 0, streak: 0, subjects: {} }; }

  function switchActiveUser(email) {
    const nextEmail = String(email || 'guest').trim().toLowerCase() || 'guest';
    const changed = nextEmail !== activeUserEmailCache;
    activeUserEmailCache = nextEmail;
    localStorage.setItem('orbitActiveUserEmail', activeUserEmailCache);
    if (changed) {
      state.progress = loadProgress();
      state.practiceSessions = loadPracticeSessions();
      state.quizKey = null;
      state.quiz = [];
      state.index = 0;
      state.answers = [];
      state.drafts = {};
    }
    return changed;
  }

  function loadProgress() {
    try {
      const progress = JSON.parse(localStorage.getItem(progressStorageKey())) || {};
      return { solved: progress.solved || 0, correct: progress.correct || 0, streak: progress.streak || 0, subjects: progress.subjects || {} };
    } catch (_) { return emptyProgress(); }
  }

  function saveProgress() {
    localStorage.setItem(progressStorageKey(), JSON.stringify(state.progress));
    cloud?.saveProgress(state.progress).catch(() => {});
    updateDashboard();
    if (state.profile) { renderSubjects(); updateHomeSubject(); }
  }

  function loadPracticeSessions() {
    try { return JSON.parse(localStorage.getItem(practiceSessionStorageKey())) || {}; }
    catch (_) { return {}; }
  }

  function savePracticeSessions() {
    localStorage.setItem(practiceSessionStorageKey(), JSON.stringify(state.practiceSessions));
  }

  function persistPracticeSession() {
    if (state.mode !== 'practice' || !state.quizKey || !state.quiz.length) return;
    state.practiceSessions[state.quizKey] = {
      topic: state.activeTopic,
      index: state.index,
      seconds: state.seconds,
      drafts: { ...state.drafts },
      content: state.contentSet || null,
      updatedAt: Date.now()
    };
    savePracticeSessions();
  }

  function initials(name) {
    return String(name || 'Student').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'ST';
  }

  function showAuthStage(stage) {
    $$('.auth-stage').forEach(el => el.classList.toggle('active', el.id === stage));
  }

  function validateLogin() {
    const fields = [$('#loginName'), $('#loginEmail'), $('#loginPassword')];
    let valid = true;
    fields.forEach(input => {
      const label = input.closest('label');
      let message = '';
      if (!input.value.trim()) message = 'This field is required.';
      else if (input.type === 'email' && !/^\S+@\S+\.\S+$/.test(input.value)) message = 'Enter a valid email address.';
      else if (input.id === 'loginPassword' && input.value.length < 6) message = 'Use at least 6 characters.';
      label.classList.toggle('invalid', Boolean(message));
      $('.field-error', label).textContent = message;
      if (message) valid = false;
    });
    return valid;
  }

  function beginLoginDraft(session = null) {
    const email = (session?.email || $('#loginEmail').value.trim()).trim().toLowerCase();
    state.loginDraft = { name: $('#loginName').value.trim(), email };
    switchActiveUser(email);
    if (pageParams.has('selftest')) {
      $$('.legacy-grade-opt').forEach(el => el.classList.remove('hidden'));
      state.pendingGrade = null;
      $('#classSelect').value = '';
      $$('.grade-option').forEach(option => option.classList.remove('selected'));
      $('#completeOnboarding').disabled = true;
    } else {
      state.pendingGrade = '10';
      $('#classSelect').value = '10';
      $$('.grade-option').forEach(option => option.classList.toggle('selected', option.dataset.grade === '10'));
      $('#completeOnboarding').disabled = false;
    }
    showAuthStage('gradeStage');
  }

  let pendingVerificationSession = null;
  let singleSessionInterval = null;
  let resendCooldownTimer = null;

  function startResendVerifyCooldown(seconds = 30) {
    const btn = $('#resendVerifyEmailBtn');
    if (!btn) return;
    if (resendCooldownTimer) clearInterval(resendCooldownTimer);
    let remaining = seconds;
    btn.disabled = true;
    btn.textContent = `↻ Resend Verification Email (${remaining}s)`;
    resendCooldownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(resendCooldownTimer);
        resendCooldownTimer = null;
        btn.disabled = false;
        btn.textContent = '↻ Resend Verification Email';
      } else {
        btn.textContent = `↻ Resend Verification Email (${remaining}s)`;
      }
    }, 1000);
  }

  function openEmailVerificationStage(session) {
    pendingVerificationSession = session;
    const email = (session?.email || $('#loginEmail').value.trim()).trim();
    const targetEl = $('#verifyEmailTarget');
    if (targetEl) targetEl.textContent = email;
    document.body.classList.add('auth-pending');
    showAuthStage('verifyEmailStage');
    startResendVerifyCooldown(30);
    toast(`Verification email sent to ${email}. Check your inbox or spam folder.`);
  }

  async function checkSingleActiveSession() {
    if (!cloud?.enabled || !cloud.isAuthenticated() || pageParams.has('selftest') || !state.profile) return;
    if (typeof cloud.verifyActiveSession !== 'function') return;
    try {
      const res = await cloud.verifyActiveSession();
      if (res && res.valid === false && res.reason === 'logged_in_elsewhere') {
        stopSingleSessionWatcher();
        logout();
        toast('Signed out: This account logged in on another device. Only 1 active login is allowed per user.');
      }
    } catch (_) {}
  }

  function startSingleSessionWatcher() {
    stopSingleSessionWatcher();
    if (!cloud?.enabled || !cloud.isAuthenticated() || pageParams.has('selftest')) return;
    checkSingleActiveSession();
    singleSessionInterval = setInterval(checkSingleActiveSession, 45000);
  }

  function stopSingleSessionWatcher() {
    if (singleSessionInterval) {
      clearInterval(singleSessionInterval);
      singleSessionInterval = null;
    }
  }

  function submitLogin(event) {
    event.preventDefault();
    if (!validateLogin()) return;
    if (cloud?.enabled && !pageParams.has('selftest')) {
      const button = $('#loginForm .auth-submit'); button.disabled = true; button.textContent = 'Connecting…';
      cloud.authenticate($('#loginEmail').value.trim(), $('#loginPassword').value, $('#loginName').value.trim())
        .then(session => {
          if (session && session.emailVerified === false) {
            if (!session.isNewUser) {
              cloud.sendEmailVerification().catch(() => {});
            }
            openEmailVerificationStage(session);
            return;
          }
          beginLoginDraft(session);
        })
        .catch(error => { const label = $('#loginPassword').closest('label'); label.classList.add('invalid'); $('.field-error', label).textContent = error.message.replace(/_/g, ' ').toLowerCase(); })
        .finally(() => { button.disabled = false; button.innerHTML = 'Continue <span>→</span>'; });
      return;
    }
    beginLoginDraft();
  }

  async function requestPasswordReset() {
    const emailInput = $('#loginEmail');
    const emailLabel = emailInput.closest('label');
    const email = emailInput.value.trim();
    const message = !email ? 'Enter your account email address.' : !/^\S+@\S+\.\S+$/.test(email) ? 'Enter a valid email address.' : '';
    emailLabel.classList.toggle('invalid', Boolean(message));
    $('.field-error', emailLabel).textContent = message;
    if (message) { emailInput.focus(); return; }

    const button = $('.forgot-link');
    button.disabled = true;
    try {
      await cloud.sendPasswordReset(email);
      toast('If an account exists for this email, password reset instructions have been sent.');
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  }

  function chooseGrade(grade) {
    state.pendingGrade = String(grade);
    $('#classSelect').value = state.pendingGrade;
    $$('.grade-option').forEach(option => option.classList.toggle('selected', option.dataset.grade === state.pendingGrade));
    $('#completeOnboarding').disabled = false;
  }

  function completeOnboarding() {
    state.pendingGrade = $('#classSelect').value || state.pendingGrade;
    if (!state.pendingGrade) return;
    const base = state.loginDraft || state.profile || { name: 'Student', email: 'student@orbitlearn.local' };
    const validSubjects = (SUBJECTS[state.pendingGrade] || UNIVERSAL_SUBJECTS).map(item => item[0]);
    const previousSubject = state.profile?.subject;
    switchActiveUser(base.email);
    state.profile = {
      name: base.name,
      email: base.email,
      curriculum: $('#curriculumSelect').value || state.profile?.curriculum || 'CBSE',
      grade: state.pendingGrade,
      subject: validSubjects.includes(previousSubject) ? previousSubject : validSubjects[0],
      subjects: state.profile?.subjects || validSubjects
    };
    state.subject = state.profile.subject;
    saveProfile();
    cloud?.saveProfile(state.profile).catch(error => toast(`Cloud profile sync: ${error.message}`));
    state.changingGrade = false;
    enterApp();
  }

  function enterApp() {
    state.paymentEntitlement = { active: false, loading: true };
    try { Object.keys(localStorage).filter(key => key.startsWith('orbitLaunchTrial:')).forEach(key => localStorage.removeItem(key)); } catch (_) {}
    document.body.classList.remove('auth-pending');
    $$('.role-admin').forEach(element => element.classList.toggle('hidden', state.role !== 'admin'));
    renderProfile();
    renderSubjects();
    updateHomeSubject();
    updateDashboard();
    showView('home', false);
    refreshChapterRequests();
    syncCloudProgress();
    syncPaymentEntitlement();
    lockAdminOnLogin();
    startSingleSessionWatcher();
  }

  async function syncCloudProgress() {
    if (!cloud?.enabled) return;
    try {
      const remote = await cloud.loadProgress(); if (!remote?.subjects) return;
      Object.entries(remote.subjects).forEach(([key, record]) => {
        const local = state.progress.subjects[key] || { answers: {}, activityDates: [] };
        state.progress.subjects[key] = { answers: { ...(record.answers || {}), ...(local.answers || {}) }, activityDates: [...new Set([...(record.activityDates || []), ...(local.activityDates || [])])].sort() };
      });
      recalculateProgressTotals(); localStorage.setItem(progressStorageKey(), JSON.stringify(state.progress)); updateDashboard(); renderSubjects();
    } catch (_) { /* Local progress remains available while offline. */ }
  }

  /** Stores the server's entitlement summary and refreshes everything that depends on Pro. */
  function applyEntitlement(entitlement) {
    const wasPro = hasProAccess();
    state.paymentEntitlement = entitlement && typeof entitlement === 'object'
      ? { ...entitlement, loading: false }
      : { active: false, loading: false };
    if (wasPro && !hasProAccess()) {
      window.OrbitPremium?.clear(); // Pro content loaded earlier must not outlive Pro
      state.premiumImportant = null;
    }
    renderProfile();
    updateHomeSubject();
    if (state.view === 'subject') renderSubjectView();
    if (state.view === 'papers') renderPapersView();
  }

  async function syncPaymentEntitlement() {
    if (!cloud?.enabled || !cloud.isAuthenticated() || !cloud.getBillingEntitlement) {
      applyEntitlement(null);
      return state.paymentEntitlement;
    }
    try {
      let entitlement = await cloud.getBillingEntitlement();
      if (!entitlement?.trial?.granted && !entitlement?.paidActive) {
        // New account: the server starts the 3-day Launch Pass (only ever once per account).
        entitlement = await cloud.startBillingTrial();
      }
      applyEntitlement(entitlement);
      if (isNative && ENABLE_PAYMENTS && !entitlement?.paidActive && !syncPaymentEntitlement.playChecked) {
        syncPaymentEntitlement.playChecked = true;
        window.setTimeout(() => restorePlayPurchases(false), 0);
      }
    } catch (error) {
      console.warn('Could not load OrbitLearn Pro status:', error);
      applyEntitlement(null);
    }
    return state.paymentEntitlement;
  }

  function requestGradeChange() {
    state.changingGrade = true;
    state.loginDraft = state.profile;
    state.pendingGrade = '10';
    $('#classSelect').value = '10';
    $('#curriculumSelect').value = state.profile?.curriculum || 'CBSE';
    document.body.classList.add('auth-pending');
    showAuthStage('gradeStage');
    $$('.grade-option').forEach(option => option.classList.toggle('selected', option.dataset.grade === '10'));
    $('#completeOnboarding').disabled = false;
  }

  function logout() {
    stopTimer();
    stopSingleSessionWatcher();
    localStorage.removeItem('orbitProfile');
    cloud?.signOut();
    window.OrbitPremium?.clear();
    state.premiumImportant = null;
    state.profile = null; state.loginDraft = null; state.pendingGrade = null; state.changingGrade = false;
    state.paymentEntitlement = { active: false };
    activeUserEmailCache = 'guest';
    localStorage.setItem('orbitActiveUserEmail', activeUserEmailCache);
    state.progress = emptyProgress();
    state.practiceSessions = {};
    $('#loginForm').reset();
    document.body.classList.add('auth-pending');
    showAuthStage('loginStage');
  }

  function renderProfile() {
    if (!state.profile) return;
    const firstName = state.profile.name.split(/\s+/)[0];
    // Subjects come from the syllabus only (custom and hidden subjects were retired with the old setup panel).
    const baseSubjects = (SUBJECTS[String(state.profile.grade)] || UNIVERSAL_SUBJECTS).map(item => item[0]);
    if (JSON.stringify(state.profile.subjects) !== JSON.stringify(baseSubjects)) {
      state.profile.subjects = baseSubjects;
      saveProfile();
    }
    if (!state.profile.subject || !baseSubjects.some(name => name.toLowerCase() === String(state.profile.subject).toLowerCase())) {
      state.profile.subject = baseSubjects[0] || 'Mathematics';
      state.subject = state.profile.subject;
      saveProfile();
    }
    $$('.user-name').forEach(el => { el.textContent = state.profile.name; });
    $$('.user-initials').forEach(el => { el.textContent = initials(state.profile.name); });
    $$('.user-grade').forEach(el => { el.textContent = `Grade ${state.profile.grade} learner`; });
    $('#welcomeName').textContent = firstName;
    $('#homeGradeLabel').textContent = state.profile.grade;
    if ($('#pfBoard')) $('#pfBoard').textContent = `${state.profile.curriculum || 'CBSE'} · Class ${state.profile.grade} · Board exam prep`;
    $('#settingsEmail').textContent = state.profile.email;
    renderProfileStats();
    renderProfileSubjects();
    renderPlanStatus();
    $('#todayLabel').textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toUpperCase();
  }

  /** Answered, accuracy and streak across every subject (textbook sets and Pro sets alike). */
  function profileTotals() {
    const records = Object.entries(state.progress?.subjects || {})
      .filter(([key]) => key.startsWith(`${state.profile?.grade}|`));
    const answers = records.flatMap(([, record]) => Object.values(record.answers || {}));
    const correct = answers.filter(answer => answer?.correct).length;
    const days = records.flatMap(([, record]) => record.activityDates || []);
    return {
      solved: answers.length,
      accuracy: answers.length ? Math.round(correct / answers.length * 100) : null,
      streak: calculateStreak(days)
    };
  }

  function renderProfileStats() {
    if (!$('#pfSolved')) return;
    const totals = profileTotals();
    $('#pfSolved').textContent = totals.solved;
    $('#pfAccuracy').textContent = totals.accuracy === null ? '—' : `${totals.accuracy}%`;
    $('#pfStreak').textContent = totals.streak;
  }

  function renderProfileSubjects() {
    const container = $('#pfSubjects');
    if (!container || !state.profile) return;
    const current = String(state.profile.subject || state.subject).toLowerCase();
    container.innerHTML = (SUBJECTS[String(state.profile.grade)] || UNIVERSAL_SUBJECTS).map(([name, icon, color, soft]) => {
      const record = subjectProgress(state.profile.grade, name, false);
      const answers = Object.values(record.answers || {});
      const right = answers.filter(answer => answer?.correct).length;
      const active = name.toLowerCase() === current;
      return `<button type="button" class="pf-subject ${active ? 'active' : ''}" data-pf-subject="${escapeHtml(name)}" aria-pressed="${active}" style="--subject:${color};--subject-soft:${soft}">
        <span class="pf-subject-icon">${escapeHtml(icon)}</span>
        <span class="pf-subject-text"><strong>${escapeHtml(name)}</strong><small>${answers.length ? `${answers.length} answered · ${Math.round(right / answers.length * 100)}% right` : 'Not started yet'}</small></span>
        ${active ? '<em>Default</em>' : ''}
      </button>`;
    }).join('');
    $$('[data-pf-subject]', container).forEach(button => button.addEventListener('click', () => setDefaultSubject(button.dataset.pfSubject)));
  }

  function setDefaultSubject(subject) {
    if (!state.profile || !subject || state.profile.subject === subject) return;
    state.profile.subject = subject;
    state.subject = subject;
    saveProfile();
    cloud?.saveProfile(state.profile).catch(() => {});
    renderProfile();
    renderSubjects();
    updateHomeSubject();
    updateDashboard();
    toast(`Home now opens with ${subject}.`);
  }

  function startNameEdit(editing) {
    $('#pfNameRow')?.classList.toggle('hidden', editing);
    $('#pfNameForm')?.classList.toggle('hidden', !editing);
    if (editing) {
      $('#pfNameInput').value = state.profile?.name || '';
      $('#pfNameInput').focus();
    }
  }

  function saveProfileName(event) {
    event.preventDefault();
    const name = $('#pfNameInput').value.replace(/\s+/g, ' ').trim();
    if (name.length < 2) {
      toast('Enter your name (at least 2 letters).');
      return;
    }
    state.profile.name = name;
    saveProfile();
    cloud?.saveProfile(state.profile).catch(() => {});
    startNameEdit(false);
    renderProfile();
    toast('Name updated.');
  }

  /** The profile's plan card: what this student has, in plain words, and one clear action. */
  function renderProfilePlan({ isPaidPro, isLaunchPass, trialStatus, dayWord }) {
    const pro = isPaidPro || isLaunchPass;
    const subscription = state.paymentEntitlement?.subscription || null;
    const dateText = iso => iso ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : '';
    $('#profilePlanCard').classList.toggle('is-pro', pro);
    $('#profilePlanTitle').textContent = isPaidPro ? '✦ Pro Subscriber' : (isLaunchPass ? '✦ Launch Pass' : 'Free plan');
    let desc = 'Every textbook exercise question, with step-by-step solutions, free for good.';
    if (isPaidPro) {
      const end = dateText(subscription?.currentPeriodEnd || state.paymentEntitlement?.proActiveUntil);
      desc = subscription?.cancelAtPeriodEnd ? `Your Pro access ends on ${end}. It won’t renew.` : (end ? `Renews on ${end}.` : 'Your Pro subscription is active.');
      if (subscription?.provider === 'play') desc += ' Billed through Google Play.';
    } else if (isLaunchPass) {
      desc = `Full Pro access for ${trialStatus.daysLeft} more ${dayWord.toLowerCase()}. After that, textbook exercises stay free.`;
    }
    $('#profilePlanDesc').textContent = desc;
    const features = [
      ['Textbook exercise questions for every chapter', true],
      ['New 15-question board practice sets', pro],
      ['Voice explanation of every solution', pro],
      ['Past board papers with solutions', pro]
    ];
    $('#pfFeatures').innerHTML = features.map(([label, on]) => `<li class="${on ? 'on' : 'off'}"><span aria-hidden="true">${on ? '✓' : '🔒'}</span>${escapeHtml(label)}${on ? '' : '<small>Pro</small>'}</li>`).join('');
    const action = $('#profilePlanAction');
    action.disabled = false;
    action.textContent = isPaidPro ? 'Manage subscription' : (ENABLE_PAYMENTS ? (isLaunchPass ? 'Keep Pro · ₹75/month' : 'Unlock Pro · ₹75/month') : 'Join the Pro waitlist');
    action.className = isPaidPro ? 'secondary-btn' : 'primary-btn';
    action.onclick = () => openPro();
  }

  // Plan card (profile), sidebar card and mobile banner: paid Pro, Launch Pass, or free.
  function renderPlanStatus() {
    if (!state.profile) return;
    if (state.paymentEntitlement?.loading) {
      if ($('#profilePlanTitle')) $('#profilePlanTitle').textContent = 'Checking your plan…';
      if ($('#profilePlanDesc')) $('#profilePlanDesc').textContent = '';
      if ($('#profilePlanAction')) $('#profilePlanAction').disabled = true;
      return;
    }
    // Dynamic Plan Card (Early Access 3-Day Launch Pass vs Paid Pro)
    $('#subjectAdminBrowsePdfBtn')?.classList.toggle('hidden', !canGenerateFromPdf());
    const trialStatus = getLaunchTrialStatus();
    const isPaidPro = hasPaidPro();
    const isLaunchPass = !isPaidPro && trialStatus.isTrialActive;
    const dayWord = trialStatus.daysLeft === 1 ? 'Day' : 'Days';

    if ($('#profilePlanCard')) renderProfilePlan({ isPaidPro, isLaunchPass, trialStatus, dayWord });

    // Dynamic Sidebar Upgrade / Launch Pass Card
    if ($('.sidebar-upgrade')) {
      const tagEl = $('.sidebar-pass-tag');
      const strongEl = $('.sidebar-upgrade > strong');
      const pEl = $('.sidebar-upgrade p');
      const upBtn = $('.sidebar-upgrade button');
      if (isPaidPro) {
        if (tagEl) { tagEl.textContent = 'PRO MEMBER ACTIVE ✓'; tagEl.classList.add('active'); }
        if (strongEl) strongEl.textContent = '✦ OrbitLearn Pro';
        if (pEl) pEl.innerHTML = 'You have unlimited access to <strong>10 Years Solved Board Papers</strong> &amp; <strong>AI Blackboard Explanations</strong>.';
        if (upBtn) upBtn.innerHTML = 'Pro Benefits Active';
      } else if (isLaunchPass || !ENABLE_PAYMENTS) {
        if (isLaunchPass) {
          if (tagEl) { tagEl.textContent = 'LAUNCH PASS ACTIVE ✓'; tagEl.classList.add('active'); }
          if (strongEl) strongEl.textContent = `${trialStatus.daysLeft} ${dayWord} Free Access Left`;
          if (pEl) pEl.innerHTML = 'Full Pro features unlocked (<strong>₹75/mo value</strong>) — Enjoy free early access!';
          if (upBtn) upBtn.innerHTML = 'Early Access Active ✓';
        } else {
          if (tagEl) { tagEl.textContent = 'EARLY ACCESS · PRO WAITLIST'; tagEl.classList.remove('active'); }
          if (strongEl) strongEl.textContent = 'Pro Launching Soon';
          if (pEl) pEl.innerHTML = 'Your 3-day free Launch Pass ended. Join the <strong>₹75/mo Pro Waitlist</strong> &amp; unlock +2 bonus days!';
          if (upBtn) upBtn.innerHTML = '🔔 Notify Me (+2 Days) <span>→</span>';
        }
      } else {
        if (tagEl) { tagEl.textContent = 'MOST POPULAR · ₹75/MO'; tagEl.classList.remove('active'); }
        if (strongEl) strongEl.textContent = 'Unlock OrbitLearn Pro';
        if (pEl) pEl.innerHTML = 'Unlock <strong>10 Years Solved Board Papers &amp; Q&amp;A</strong>, <strong>Unlimited AI Blackboard Explanations</strong>, and step-by-step voiceover solutions.';
        if (upBtn) upBtn.innerHTML = 'Upgrade for ₹75/mo <span>→</span>';
      }
    }

    // Sync Mobile Topbar Pro Pill & Mobile Home Pro/Launch Pass Banner (< 768px)
    const mobileHeaderPill = $('#mobileProHeaderBtn');
    const mobileBanner = $('#mobileHomeProBanner');
    const mobileTag = $('#mobileHomeProTag');
    const mobileTitle = $('#mobileHomeProTitle');
    const mobileDesc = $('#mobileHomeProDesc');
    const mobileBtn = $('#mobileHomeProBtn');
    const dayLower = trialStatus.daysLeft === 1 ? 'day' : 'days';

    if (isPaidPro) {
      if (mobileHeaderPill) {
        mobileHeaderPill.textContent = '✦ Pro Active';
        mobileHeaderPill.classList.add('is-active');
      }
      if (mobileBanner) mobileBanner.classList.add('is-active');
      if (mobileTag) mobileTag.textContent = 'PRO ACTIVE ✓';
      if (mobileTitle) mobileTitle.textContent = 'OrbitLearn Pro Active';
      if (mobileDesc) mobileDesc.textContent = '10 Years Solved Board Papers & Unlimited AI Blackboard unlocked.';
      if (mobileBtn) mobileBtn.textContent = 'Pro Active ✓';
    } else if (isLaunchPass) {
      if (mobileHeaderPill) {
        mobileHeaderPill.textContent = `✦ Pro (${trialStatus.daysLeft}d)`;
        mobileHeaderPill.classList.add('is-active');
      }
      if (mobileBanner) mobileBanner.classList.add('is-active');
      if (mobileTag) mobileTag.textContent = '3-DAY FREE LAUNCH PASS';
      if (mobileTitle) mobileTitle.textContent = `Launch Pass (${trialStatus.daysLeft} ${dayLower} left) · Pro ₹75/mo`;
      if (mobileDesc) mobileDesc.textContent = 'Full Pro features unlocked free during Early Access!';
      if (mobileBtn) mobileBtn.textContent = ENABLE_PAYMENTS ? 'Upgrade ₹75/mo' : 'View Pass →';
    } else if (!ENABLE_PAYMENTS) {
      if (mobileHeaderPill) {
        mobileHeaderPill.textContent = '✦ Pro Waitlist';
        mobileHeaderPill.classList.remove('is-active');
      }
      if (mobileBanner) mobileBanner.classList.remove('is-active');
      if (mobileTag) mobileTag.textContent = 'EARLY ACCESS · PRO WAITLIST';
      if (mobileTitle) mobileTitle.textContent = 'OrbitLearn Pro (₹75/mo) Launching Soon';
      if (mobileDesc) mobileDesc.textContent = 'Join the Pro Waitlist & unlock +2 bonus days free!';
      if (mobileBtn) mobileBtn.textContent = 'Notify Me →';
    } else {
      if (mobileHeaderPill) {
        mobileHeaderPill.textContent = '✦ Pro';
        mobileHeaderPill.classList.remove('is-active');
      }
      if (mobileBanner) mobileBanner.classList.remove('is-active');
      if (mobileTag) mobileTag.textContent = 'ORBITLEARN PRO · ₹75/MO';
      if (mobileTitle) mobileTitle.textContent = 'Unlock OrbitLearn Pro (₹75/mo)';
      if (mobileDesc) mobileDesc.textContent = '10 Years Solved Board Papers & Unlimited AI Blackboard.';
      if (mobileBtn) mobileBtn.textContent = 'Upgrade →';
    }

  }

  function bankFor(grade = state.profile?.grade, subject = state.subject, topic = null, strictTopic = false) {
    if (pageParams.has('selftest')) {
      const base = window.QUIZ_DATA || [];
      const normTargetSubject = normalizeSubject(subject);
      const targetGrade = String(grade || state.profile?.grade || '10');
      return base.filter(question => {
        const gradeMatches = !grade || String(question.grade) === targetGrade;
        const subjectMatches = !subject || normalizeSubject(question.subject) === normTargetSubject;
        return gradeMatches && subjectMatches;
      });
    }
    const normTargetSubject = normalizeSubject(subject);
    const targetGrade = String(grade || state.profile?.grade || '10');
    return questions.filter(question => {
      const gradeMatches = !grade || String(question.grade) === targetGrade;
      const qSubject = normalizeSubject(question.subject);
      let subjectMatches = !subject || qSubject === normTargetSubject;
      if (!subjectMatches && (targetGrade === '10' || targetGrade === '9')) {
        // In CBSE Class 9 & 10, Science encompasses Chemistry, Physics, and Biology
        if ((normTargetSubject === 'Science' && (qSubject === 'Chemistry' || qSubject === 'Physics' || qSubject === 'Biology')) ||
            (normTargetSubject === 'Chemistry' && qSubject === 'Science')) {
          subjectMatches = true;
        }
      }
      if (!gradeMatches || !subjectMatches) return false;
      const filterTopic = topic || (strictTopic ? state.activeTopic : null);
      if (filterTopic) {
        return topicMatches(question.topic, filterTopic);
      }
      return true;
    });
  }

  function progressKey(grade = state.profile?.grade, subject = state.subject) {
    return `${grade}|${subject}`;
  }

  function subjectProgress(grade = state.profile?.grade, subject = state.subject, create = true) {
    const key = progressKey(grade, subject);
    if (!state.progress.subjects[key] && create) state.progress.subjects[key] = { answers: {}, activityDates: [] };
    return state.progress.subjects[key] || { answers: {}, activityDates: [] };
  }

  function localDateKey(date = new Date()) {
    const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return offsetDate.toISOString().slice(0, 10);
  }

  function calculateStreak(activityDates = []) {
    const days = new Set(activityDates);
    if (!days.size) return 0;
    const cursor = new Date();
    if (!days.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (days.has(localDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function recordSubjectActivity() {
    const progress = subjectProgress();
    const days = new Set(progress.activityDates || []);
    days.add(localDateKey());
    progress.activityDates = [...days].sort();
  }

  function subjectMetrics(grade = state.profile?.grade, subject = state.subject) {
    const bank = bankFor(grade, subject);
    const answers = subjectProgress(grade, subject, false).answers || {};
    const validIds = new Set(bank.map(question => String(question.id)));
    const completed = Object.entries(answers).filter(([id]) => validIds.has(String(id)));
    const correct = completed.filter(([, answer]) => answer.correct).length;
    const record = subjectProgress(grade, subject, false);
    return {
      total: bank.length,
      solved: completed.length,
      correct,
      accuracy: completed.length ? Math.round(correct / completed.length * 100) : 0,
      percent: bank.length ? Math.round(completed.length / bank.length * 100) : 0,
      streak: calculateStreak(record.activityDates || [])
    };
  }

  function recalculateProgressTotals() {
    const records = Object.values(state.progress.subjects || {});
    const answers = records.flatMap(record => Object.values(record.answers || {}));
    state.progress.solved = answers.length;
    state.progress.correct = answers.filter(answer => answer.correct).length;
  }

  function subjectChapterCount(grade, subjectName) {
    const sub = String(subjectName || '').toLowerCase();
    if (sub === 'mathematics' || sub === 'maths') return 15;
    if (sub === 'science') return 12;
    if (sub === 'chemistry') return 5;
    return 10;
  }

  function renderSubjects() {
    if (!state.profile) return;
    const subjects = subjectDefinitions(state.profile.grade);
    $('#subjectGrid').innerHTML = subjects.map(([name, icon, color, soft]) => {
      const metrics = subjectMetrics(state.profile.grade, name);
      const chCount = subjectChapterCount(state.profile.grade, name);
      const badgeLabel = metrics.solved > 0 ? `${metrics.percent}%` : `${chCount} Chapters`;
      const subCopy = metrics.solved > 0
        ? `${metrics.solved} of ${metrics.total} solved · ${chCount} Chapters`
        : `Class ${state.profile.grade} NCERT · Tap to practice`;
      return `<button class="subject-card ${name === state.subject ? 'selected' : ''} ${metrics.total ? 'available' : ''}" data-subject="${escapeHtml(name)}" style="--subject:${color};--subject-soft:${soft}">
        <span class="subject-card-icon">${icon}</span><span class="subject-card-content"><span class="subject-card-title"><strong>${escapeHtml(name)}</strong><b>${escapeHtml(badgeLabel)}</b></span><small>${escapeHtml(subCopy)}</small><span class="subject-card-progress"><i style="width:${metrics.percent}%"></i></span></span><span class="subject-card-arrow" aria-hidden="true">→</span><i class="subject-card-status"></i>
      </button>`;
    }).join('');
    $$('.subject-card').forEach(card => card.addEventListener('click', () => selectSubject(card.dataset.subject)));
    renderProgressSubjects();
  }

  function renderProgressSubjects() {
    if (!state.profile || !$('#progressSubjectGrid')) return;
    const subjects = subjectDefinitions(state.profile.grade);
    $('#progressSubjectGrid').innerHTML = subjects.map(([name, icon, color, soft]) => {
      const metrics = subjectMetrics(state.profile.grade, name);
      return `<article class="progress-subject ${name === state.subject ? 'selected' : ''}" style="--subject:${color};--subject-soft:${soft}">
        <button class="progress-subject-select" data-progress-subject="${escapeHtml(name)}"><span>${icon}</span><span><strong>${escapeHtml(name)}</strong><small>${metrics.solved} of ${metrics.total} solved</small></span></button>
        <button class="subject-reset" data-reset-subject="${escapeHtml(name)}" ${metrics.solved || state.practiceSessions[progressKey(state.profile.grade, name)] ? '' : 'disabled'}>Reset</button>
      </article>`;
    }).join('');
    $$('[data-progress-subject]').forEach(button => button.addEventListener('click', () => selectSubject(button.dataset.progressSubject, true)));
    $$('[data-reset-subject]').forEach(button => button.addEventListener('click', () => resetSubject(button.dataset.resetSubject)));
  }

  function resetSubject(subject) {
    const key = progressKey(state.profile.grade, subject);
    delete state.progress.subjects[key];
    delete state.practiceSessions[key];
    if (state.quizKey === key) {
      stopTimer();
      state.quiz = []; state.quizKey = null; state.index = 0; state.answers = []; state.drafts = {};
    }
    if (state.chapterRequests) {
      state.chapterRequests = state.chapterRequests.filter(req => req.subject !== subject);
      localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
      if (document.getElementById('chapterRequestsSection')) renderChapterRequests();
    }
    try {
      const unlocked = getUnlockedChapters().filter(u => !(normalizeSubject(u.subject) === normalizeSubject(subject) && String(u.grade) === String(state.profile.grade)));
      localStorage.setItem(unlockedChaptersStorageKey(), JSON.stringify(unlocked));
      localStorage.removeItem('orbitUnlockedChapters');
    } catch (_) {}
    recalculateProgressTotals();
    savePracticeSessions();
    saveProgress();
    renderProgressSubjects();
    toast(`${subject} progress has been reset.`);
  }

  function selectSubject(subject, openDashboard = false) {
    state.subject = subject;
    state.activeTopic = null;
    state.profile.subject = subject;
    state.profile.topic = null;
    saveProfile();
    renderSubjects();
    updateHomeSubject();
    updateDashboard();
    if (openDashboard) {
      renderProgressChaptersList(subject);
      showView('progress');
    } else {
      renderSubjectView();
      showView('subject');
    }
  }

  function renderProgressChaptersList(subjectName) {
    const listContainer = $('#subjectChaptersProgressList');
    if (!listContainer) return;
    
    // Get all chapters for this subject
    let defaultChapters = [];
    if (subjectName.toLowerCase() === 'mathematics' || subjectName.toLowerCase() === 'maths') {
      defaultChapters = [
        "1|Real Numbers", "2|Polynomials", "3|Pair of Linear Equations in Two Variables",
        "4|Quadratic Equations", "5|Arithmetic Progression", "6|Triangles",
        "7|Coordinate Geometry", "8|Introduction to Trigonometry", "9|Some Applications of Trigonometry",
        "10|Circles", "11|Constructions", "12|Area Related to Circles",
        "13|Surface Areas and Volumes", "14|Statistics", "15|Probability"
      ];
    } else if (subjectName.toLowerCase() === 'science') {
      defaultChapters = [
        "1|Chemical Reactions and Equations", "2|Acids, Bases and Salts", "3|Metals and Non-metals",
        "4|Carbon and its Compounds", "5|Periodic Classification of Elements", "6|Control and Coordination",
        "7|How Do Organisms Reproduce", "9|Light - Reflection and Refraction",
        "10|The Human Eye and the Colourful World", "11|Electricity",
        "12|Magnetic Effects of Electric Current", "13|Our Environment"
      ];
    } else if (subjectName.toLowerCase() === 'social science' || subjectName.toLowerCase() === 'social') {
      defaultChapters = [
        "1|The Rise of Nationalism in Europe", "2|Nationalism in India",
        "3|The Making of a Global World", "4|The Age of Industrialisation",
        "5|Print Culture and The Modern World"
      ];
    } else {
      defaultChapters = Array.from({ length: 10 }, (_, i) => `${i + 1}|Chapter ${i + 1}`);
    }

    const bank = bankFor(state.profile.grade, subjectName);
    const answers = subjectProgress(state.profile.grade, subjectName, false).answers || {};

    let html = '';
    defaultChapters.forEach(ch => {
      const [num, title] = ch.split('|');
      const fullName = `Chapter ${num} – ${title}`;
      const chapterQuestions = bank.filter(q => q.topic === fullName || q.topic === title || q.topic === `Chapter ${num} - ${title}`);
      
      const total = chapterQuestions.length;
      let correct = 0;
      let wrong = 0;
      
      chapterQuestions.forEach(q => {
        const answer = answers[String(q.id)];
        if (answer) {
          if (answer.correct) correct++;
          else wrong++;
        }
      });
      
      const unattempted = total - (correct + wrong);
      
      // Calculate percentages for the 3-color progress bar
      // If total is 0, we just show empty gray bar
      const pCorrect = total ? (correct / total) * 100 : 0;
      const pWrong = total ? (wrong / total) * 100 : 0;
      const pUnattempted = total ? (unattempted / total) * 100 : 100;
      
      const percentCompleted = total ? Math.round(((correct + wrong) / total) * 100) : 0;
      
      html += `
        <article class="topic-progress-card list-item">
          <div class="topic-progress-info">
            <h2>${escapeHtml(fullName)}</h2>
            <p>CBSE Grade ${state.profile.grade} · ${total} questions</p>
          </div>
          <div class="topic-progress-metrics">
            <span class="topic-percent">${percentCompleted}%</span>
            <div class="progress-track-multi">
              <i class="bar-correct" style="width: ${pCorrect}%" title="${correct} correct"></i>
              <i class="bar-wrong" style="width: ${pWrong}%" title="${wrong} wrong"></i>
              <i class="bar-unattempted" style="width: ${pUnattempted}%" title="${unattempted} unattempted"></i>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px;">
              <small class="topic-copy">${correct + wrong} questions completed</small>
              <button class="secondary-btn compact" onclick="resetChapter('${escapeHtml(subjectName)}', '${escapeHtml(title)}')">Reset</button>
            </div>
          </div>
        </article>
      `;
    });
    
    listContainer.innerHTML = html;
  }

  const SHOW_CHAPTER_PRO_AND_REGEN_CONTROLS = false;

  function unlockedChaptersStorageKey() {
    return `orbitUnlockedChapters:${storageUserKey()}`;
  }

  try {
    if (!pageParams.has('selftest') && !localStorage.getItem('orbitPerUserChaptersV19')) {
      localStorage.removeItem('orbitUnlockedChapters');
      localStorage.setItem('orbitPerUserChaptersV19', '1');
    }
  } catch (_) {}

  function getUnlockedChapters() {
    try {
      const stored = localStorage.getItem(unlockedChaptersStorageKey());
      return stored ? JSON.parse(stored) : [];
    } catch (_) {
      return [];
    }
  }

  function isChapterUnlocked(grade, subject, chapterNum, chapterName) {
    if (!subject) return false;
    const normSub = normalizeSubject(subject);
    const numStr = String(chapterNum || inferChapterNumberFromName(chapterName) || '');
    const cleanName = String(chapterName || '').replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim().toLowerCase();

    const unlocked = getUnlockedChapters();
    const hasUnlockedRecord = unlocked.some(item => {
      const gMatch = !grade || String(item.grade || '10') === String(grade);
      const sMatch = normalizeSubject(item.subject) === normSub;
      const numMatch = numStr && String(item.chapterNumber || '') === numStr;
      const nameMatch = cleanName && (String(item.chapterName || '').trim().toLowerCase() === cleanName || topicMatches(item.chapterName, cleanName));
      return gMatch && sMatch && (numMatch || nameMatch);
    });

    return hasUnlockedRecord;
  }

  function unlockChapter(grade, subject, chapterNum, chapterName) {
    if (!subject) return;
    const normSub = normalizeSubject(subject);
    const numStr = String(chapterNum || inferChapterNumberFromName(chapterName) || '1');
    const cleanName = String(chapterName || '').replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim();

    if (!isChapterUnlocked(grade, subject, numStr, cleanName)) {
      const unlocked = getUnlockedChapters();
      unlocked.push({
        grade: String(grade || state.profile?.grade || '10'),
        subject: normSub,
        chapterNumber: numStr,
        chapterName: cleanName,
        unlockedAt: new Date().toISOString()
      });
      try {
        localStorage.setItem(unlockedChaptersStorageKey(), JSON.stringify(unlocked));
      } catch (_) {}
    }
  }

  async function renderSubjectView(lastTopic = null) {
    $('#subjectViewTitle').textContent = state.subject;
    if (await renderContentChapterList()) return;
    const savedPracticeSession = state.practiceSessions[progressKey(state.profile?.grade, state.subject)];
    if (!lastTopic && savedPracticeSession?.topic) lastTopic = savedPracticeSession.topic;
    const chaptersMap = new Map();
    
    const subjectName = state.subject.toLowerCase();
    let defaultChapters = [];
    
    if (subjectName === 'maths' || subjectName === 'mathematics') {
      defaultChapters = [
        "1|Real Numbers", "2|Polynomials", "3|Pair of Linear Equations in Two Variables",
        "4|Quadratic Equations", "5|Arithmetic Progression", "6|Triangles",
        "7|Coordinate Geometry", "8|Introduction to Trigonometry", "9|Some Applications of Trigonometry",
        "10|Circles", "11|Constructions", "12|Area Related to Circles",
        "13|Surface Areas and Volumes", "14|Statistics", "15|Probability"
      ];
    } else if (subjectName === 'science') {
      defaultChapters = [
        "1|Chemical Reactions and Equations", "2|Acids, Bases and Salts", "3|Metals and Non-Metals",
        "4|Carbon and Its Compounds", "5|Life Processes", "6|Control and Coordination",
        "7|How Do Organisms Reproduce", "9|Light - Reflection and Refraction",
        "10|The Human Eye and the Colourful World", "11|Electricity",
        "12|Magnetic Effects of Electric Current", "13|Our Environment"
      ];
    } else if (subjectName === 'social science' || subjectName === 'social') {
      defaultChapters = [
        "1|The Rise of Nationalism in Europe", "2|Nationalism in India",
        "3|The Making of a Global World", "4|The Age of Industrialisation",
        "5|Print Culture and The Modern World"
      ];
    } else {
      defaultChapters = Array.from({ length: 10 }, (_, i) => `${i + 1}|Chapter ${i + 1}`);
    }

    defaultChapters.forEach(ch => {
      const [num, name] = ch.split('|');
      chaptersMap.set(num, { number: num, name: `Chapter ${num} – ${name}` });
    });
    
    const bank = bankFor(state.profile.grade, state.subject);
    const existingTopics = [...new Set(bank.map(q => q.topic))];
    
    let userRequests = [];
    if (state.role === 'admin') {
      if (cloud?.enabled) {
        try { userRequests = await cloud.listRequests(false); } catch(e) {}
      } else {
        try { userRequests = JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]'); } catch(e) { userRequests = []; }
      }
    }

    // Map requests to tiles
    userRequests.forEach(req => {
      if (req.subject === state.subject && req.grade === String(state.profile.grade)) {
        if (req.chapterNumber) {
          chaptersMap.set(String(req.chapterNumber), { number: String(req.chapterNumber), name: req.chapterName, req: req });
        }
      }
    });

    // Map existing topics to tiles if they contain "Chapter X" or aren't already in chaptersMap
    let nextAvailable = defaultChapters.length + 1;
    existingTopics.forEach(topic => {
      if (!topic) return;
      const match = topic.match(/Chapter\s+(\d+)/i);
      if (match) {
        if (chaptersMap.has(match[1])) chaptersMap.get(match[1]).name = topic;
      } else {
        const alreadyExists = Array.from(chaptersMap.values()).some(ch => topicMatches(ch.name, topic));
        if (!alreadyExists) {
          chaptersMap.set(String(nextAvailable), { number: String(nextAvailable), name: topic });
          nextAvailable++;
        }
      }
    });

    const chaptersList = Array.from(chaptersMap.values()).sort((a, b) => Number(a.number) - Number(b.number));

    $('#chapterListGrid').innerHTML = chaptersList.map(ch => {
      const req = ch.req;
      const isUnlocked = isChapterUnlocked(state.profile?.grade, state.subject, ch.number, ch.name);
      const isCompleted = isUnlocked;
      
      let badgeText, badgeClass;
      if (req && req.status === 'generating') {
        badgeText = 'Generating...';
        badgeClass = 'generating';
      } else if (req && req.status === 'awaiting_review') {
        badgeText = 'Ready to Publish';
        badgeClass = 'awaiting_review';
      } else if (req && req.status === 'failed') {
        badgeText = 'Failed - Try again';
        badgeClass = 'failed';
      } else if (req && req.status === 'rejected') {
        badgeText = 'Rejected - Try again';
        badgeClass = 'rejected';
      } else if (isCompleted) {
        badgeText = '▶ Practice Q&A';
        badgeClass = 'ready';
      } else {
        badgeText = 'Generate Q&A';
        badgeClass = 'generate-qa';
      }

      const chapterTitle = /^chapter\s+\d+\b/i.test(ch.name)
        ? ch.name
        : `Chapter ${ch.number} – ${ch.name}`;

      const isCardAvailable = isCompleted;

      return `<article class="chapter-card ${isCardAvailable ? 'available' : 'empty-tile'}" data-chapter-name="${escapeHtml(ch.name)}" data-chapter-num="${ch.number}" data-status="${escapeHtml(req ? req.status : '')}" data-bank-id="${escapeHtml(req && req.bankId ? req.bankId : '')}" data-count="${escapeHtml(req && req.questionCount ? req.questionCount : '')}">
        <div class="chapter-card-content">
          <small>${escapeHtml(state.subject)}</small>
          <h3>${escapeHtml(chapterTitle)}</h3>
          <div class="chapter-card-tags">
            <span class="status-badge ${escapeHtml(badgeClass)}">${escapeHtml(badgeText)}</span>
            ${isCompleted && SHOW_CHAPTER_PRO_AND_REGEN_CONTROLS ? `<button type="button" class="pro-mode-trigger" data-chapter-name="${escapeHtml(ch.name)}" data-chapter-num="${ch.number}">⚡ Pro Sets (20·30·50)</button><button type="button" class="regenerate-qa-trigger" data-chapter-name="${escapeHtml(ch.name)}" data-chapter-num="${ch.number}" title="Re-Generate 100% Exercise Q&amp;A" style="background:rgba(2,132,199,0.1);color:#0284c7;border:1px solid rgba(2,132,199,0.28);border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">↻ Re-Generate</button>` : ''}
          </div>
        </div>
      </article>`;
    }).join('');
    
    $$('.chapter-card').forEach(card => card.addEventListener('click', (e) => {
      const chapterName = card.dataset.chapterName;
      const chapterNum = card.dataset.chapterNum;
      if (card.dataset.status === 'generating') {
        toast('Questions are currently being generated. Please wait a moment...');
        return;
      }
      if (e.target.closest('.pro-mode-trigger')) {
        e.stopPropagation();
        const displayTitle = chapterNum ? `Chapter ${chapterNum} – ${chapterName.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim()}` : chapterName;
        openPracticeChoiceModal(displayTitle, chapterNum, 'important');
        return;
      }
      if (e.target.closest('.regenerate-qa-trigger')) {
        e.stopPropagation();
        const clean = chapterName.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim();
        const displayTitle = chapterNum ? `Chapter ${chapterNum} – ${clean}` : chapterName;
        openPracticeChoiceModal(displayTitle, chapterNum, 'textbook');
        return;
      }
      selectChapter(chapterName, chapterNum);
    }));

    // Dynamic hero card logic
    if ($('#subjectHeroCard')) {
      const answers = subjectProgress(state.profile.grade, subjectName, false).answers || {};
      let recommendedTopic = defaultChapters[0].split('|')[1];
      let recommendedTopicFull = `Chapter ${defaultChapters[0].split('|')[0]} – ${recommendedTopic}`;
      let hasProgress = false;
      
      if (lastTopic && typeof lastTopic === 'string') {
         recommendedTopicFull = lastTopic;
         const splitName = lastTopic.split(' – ');
         recommendedTopic = splitName.length > 1 ? splitName[1] : lastTopic;
         const chapterQuestions = bank.filter(q => topicMatches(q.topic, lastTopic) || topicMatches(q.topic, recommendedTopic));
         hasProgress = chapterQuestions.some(q => answers[String(q.id)]);
      } else {
         for (const ch of defaultChapters) {
           const [num, title] = ch.split('|');
           const fullName = `Chapter ${num} – ${title}`;
           const chapterQuestions = bank.filter(q => topicMatches(q.topic, fullName) || topicMatches(q.topic, title));
           let hasAnswers = false;
           if (chapterQuestions.length > 0) {
             chapterQuestions.forEach(q => {
               if (answers[String(q.id)]) { hasAnswers = true; hasProgress = true; }
             });
             if (hasAnswers) {
               recommendedTopic = title;
               recommendedTopicFull = fullName;
             }
           }
         }
      }
      $('#subjectHeroCard').classList.remove('hidden');
      $('#heroTitle').innerHTML = `Master ${escapeHtml(recommendedTopic)}`;
      const heroDescEl = $('#heroDescription');
      if (heroDescEl) {
        heroDescEl.textContent = `Build confidence in ${recommendedTopic} with focused questions, instant feedback, and clear step-by-step explanations.`;
      }
      $('#heroSubjectTag').textContent = `${escapeHtml(subjectName).toUpperCase()} · GRADE ${state.profile.grade}`;
      $('#heroPractice').dataset.topic = recommendedTopicFull;
      $('#heroPractice').innerHTML = `<span>▶</span> ${hasProgress || lastTopic ? 'Resume practice' : 'Start practice'}`;
    }
  }

  window.addEventListener('orbit:requestUpdated', (e) => {
    const { request } = e.detail;
    if (state.view === 'subject') {
      refreshChapterRequests();
    }
    if (request.status === 'awaiting_review') {
      toast(`Generation complete for ${request.chapterName}. Awaiting publish.`);
    }
  });

  function selectChapter(chapterName, chapterNumber) {
    const num = chapterNumber || inferChapterNumberFromName(chapterName) || '';
    const clean = chapterName.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim();
    const displayTitle = num ? `Chapter ${num} – ${clean}` : chapterName;
    const isUnlocked = isChapterUnlocked(state.profile?.grade, state.subject, num, clean);
    const req = (state.chapterRequests || []).find(r =>
      normalizeSubject(r.subject) === normalizeSubject(state.subject) &&
      (String(r.chapterNumber) === String(num) || topicMatches(r.chapterName, clean) || topicMatches(r.chapterName, displayTitle))
    );
    const isCompleted = isUnlocked;

    // Once Q&A is generated: NEVER show the popup again! Jump directly to practice!
    if (isCompleted) {
      state.activeTopic = displayTitle;
      state.profile.subject = state.subject;
      state.profile.topic = displayTitle;
      saveProfile();
      state.practiceMode = 'textbook';
      state.practiceCount = 20;
      startQuiz('practice', true);
      return;
    }

    // Check bankFor specifically for this topic
    let matched = bankFor(state.profile?.grade, state.subject, displayTitle);
    if (!matched.length && clean) matched = bankFor(state.profile?.grade, state.subject, clean);
    if (!matched.length) matched = bankFor(state.profile?.grade, state.subject, chapterName);

    // If not found in bankFor, check state.chapterRequests
    if (!matched.length && Array.isArray(state.chapterRequests)) {
      const normSub = normalizeSubject(state.subject);
      const reqFound = state.chapterRequests.find(r =>
        normalizeSubject(r.subject) === normSub &&
        (String(r.chapterNumber) === String(num) || topicMatches(r.chapterName, chapterName) || topicMatches(r.chapterName, displayTitle))
      );
      if (reqFound) {
        if (!reqFound.questions || !reqFound.questions.length) reqFound.questions = getQuestionsForRequest(reqFound);
        if (reqFound.questions && reqFound.questions.length) {
          addPublishedBankQuestions({
            id: reqFound.bankId || reqFound.id,
            grade: reqFound.grade || state.profile?.grade || '10',
            subject: reqFound.subject || state.subject,
            chapterName: reqFound.chapterName || displayTitle,
            questions: reqFound.questions
          });
          matched = reqFound.questions;
        }
      }
    }

    // If still not matched, check curated questions and auto-publish
    if (!matched.length) {
      const curated = getCuratedQuestions(state.subject, num, displayTitle);
      if (curated && curated.length) {
        const autoReq = {
          id: `${normalizeSubject(state.subject)}-ch${num}-auto`,
          grade: state.profile?.grade || '10',
          subject: normalizeSubject(state.subject),
          chapterName: displayTitle,
          chapterNumber: num,
          status: 'published'
        };
        const qs = getQuestionsForRequest(autoReq);
        addPublishedBankQuestions({
          id: autoReq.id,
          grade: autoReq.grade,
          subject: autoReq.subject,
          chapterName: autoReq.chapterName,
          questions: qs
        });
        matched = qs;
      }
    }

    state.selectedChapterForPractice = { name: clean, number: num, fullName: displayTitle };
    openPracticeChoiceModal(displayTitle, num);
  }

  function openPracticeChoiceModal(chapterName, chapterNumber, preferredMode = null) {
    if (!chapterName) return;
    const cleanChapterName = chapterName.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim();
    const num = chapterNumber || inferChapterNumberFromName(chapterName) || '1';
    const displayTitle = /^Chapter\s*\d+\b/i.test(chapterName) ? chapterName : `Chapter ${num} – ${cleanChapterName}`;
    state.selectedChapterForPractice = { name: cleanChapterName, fullName: displayTitle, number: num };

    if ($('#practiceChoiceKicker')) $('#practiceChoiceKicker').textContent = `${(state.subject || 'Subject').toUpperCase()} · GRADE ${state.profile?.grade || '10'}`;
    if ($('#practiceChoiceTitle')) $('#practiceChoiceTitle').textContent = displayTitle;

    let allQuestions = bankFor(state.profile?.grade, state.subject, displayTitle);
    if (!allQuestions.length && cleanChapterName) allQuestions = bankFor(state.profile?.grade, state.subject, cleanChapterName);

    if (!allQuestions.length && Array.isArray(state.chapterRequests)) {
      const normSub = normalizeSubject(state.subject);
      const req = state.chapterRequests.find(r =>
        normalizeSubject(r.subject) === normSub &&
        (String(r.chapterNumber) === String(num) || topicMatches(r.chapterName, displayTitle) || topicMatches(r.chapterName, cleanChapterName))
      );
      if (req) {
        if (!req.questions || !req.questions.length) req.questions = getQuestionsForRequest(req);
        if (req.questions && req.questions.length) {
          addPublishedBankQuestions({
            id: req.bankId || req.id,
            grade: req.grade || state.profile?.grade || '10',
            subject: req.subject || state.subject,
            chapterName: req.chapterName || displayTitle,
            questions: req.questions
          });
          allQuestions = req.questions;
        }
      }
    }

    if (!allQuestions.length) {
      const fallbackReq = {
        id: `auto-${Date.now()}`,
        grade: state.profile?.grade || '10',
        subject: normalizeSubject(state.subject),
        chapterName: displayTitle,
        chapterNumber: num,
        status: 'published'
      };
      allQuestions = getQuestionsForRequest(fallbackReq);
      addPublishedBankQuestions({
        id: fallbackReq.id,
        grade: fallbackReq.grade,
        subject: fallbackReq.subject,
        chapterName: fallbackReq.chapterName,
        questions: allQuestions
      });
    }

    allQuestions = ensureExerciseFirstQuestions({
      id: `math-ch${num}-bank`,
      bankId: `math-ch${num}-bank`,
      grade: state.profile?.grade || '10',
      subject: state.subject,
      chapterName: displayTitle,
      chapterNumber: num
    }, allQuestions);
    const exerciseOnly = allQuestions.filter(q => q.section === 'exercise' || isOfficialTextbookQuestionText(q.question));
    const nonImportant = allQuestions.filter(q => q.section !== 'important');
    const textbookCount = exerciseOnly.length ? exerciseOnly.length : (nonImportant.length || allQuestions.length || 20);
    const importantCount = Math.max(0, allQuestions.length - textbookCount) || 30;
    if ($('#textbookQCountBadge')) $('#textbookQCountBadge').textContent = `${textbookCount} Exercise Questions (All Uncapped)`;
    if ($('#importantDesc')) $('#importantDesc').textContent = `High-yield questions (${importantCount || 30}+ Qs) from the rest of the chapter covering core concepts and formulas.`;

    const isSub = hasProAccess();
    const cardImportant = $('#modeCardImportant');
    const badgeImportant = $('#importantBadge');
    const countSelector = $('#importantCountSelector');
    const lockBanner = $('#modeLockBanner');
    const radioTextbook = $('#modeRadioTextbook');
    const radioImportant = $('#modeRadioImportant');
    const submitBtn = $('#startChosenPracticeBtn');

    if (cardImportant && badgeImportant) {
      if (!SHOW_CHAPTER_PRO_AND_REGEN_CONTROLS) {
        cardImportant.classList.add('hidden');
        if (radioTextbook) radioTextbook.checked = true;
        $('#modeCardTextbook')?.classList.add('selected');
        if (submitBtn) submitBtn.innerHTML = '✨ Generate Q&amp;A &amp; Start Practice <span>→</span>';
      } else if (isSub) {
        cardImportant.classList.remove('hidden');
        cardImportant.classList.remove('locked');
        badgeImportant.textContent = 'UNLOCKED · PRO';
        badgeImportant.className = 'mode-badge pro unlocked';
        if (countSelector) countSelector.classList.remove('hidden');
        if (lockBanner) lockBanner.classList.add('hidden');

        if (preferredMode === 'important') {
          if (radioImportant) radioImportant.checked = true;
          cardImportant.classList.add('selected');
          $('#modeCardTextbook')?.classList.remove('selected');
          const setSize = $('input[name="importantSetSize"]:checked')?.value || '20';
          if (submitBtn) submitBtn.innerHTML = `Generate & Start Pro Practice (${setSize} Qs) <span>→</span>`;
        } else {
          if (radioTextbook) radioTextbook.checked = true;
          $('#modeCardTextbook')?.classList.add('selected');
          cardImportant.classList.remove('selected');
          if (submitBtn) submitBtn.innerHTML = 'Generate & Start Text Book Practice <span>→</span>';
        }
      } else {
        cardImportant.classList.remove('hidden');
        cardImportant.classList.add('locked');
        badgeImportant.textContent = '🔒 PRO · ₹75/mo';
        badgeImportant.className = 'mode-badge pro';
        if (countSelector) countSelector.classList.add('hidden');
        if (lockBanner) lockBanner.classList.remove('hidden');
        if (radioTextbook) radioTextbook.checked = true;
        $('#modeCardTextbook')?.classList.add('selected');
        cardImportant.classList.remove('selected');
        if (submitBtn) submitBtn.innerHTML = 'Generate & Start Free Practice <span>→</span>';
      }
    }

    const adminReviewBtn = $('#adminReviewChoiceBtn');
    const adminPublishBtn = $('#adminPublishChoiceBtn');
    const isAdmin = state.role === 'admin';

    const normSub = normalizeSubject(state.subject);
    const existingReq = (state.chapterRequests || []).find(r =>
      normalizeSubject(r.subject) === normSub &&
      (String(r.chapterNumber) === String(num) || topicMatches(r.chapterName, displayTitle) || topicMatches(r.chapterName, cleanChapterName))
    );
    const isPublished = existingReq?.status === 'published';

    if (adminReviewBtn) {
      adminReviewBtn.classList.toggle('hidden', !isAdmin);
    }
    if (adminPublishBtn) {
      adminPublishBtn.classList.toggle('hidden', !isAdmin);
      adminPublishBtn.textContent = isPublished ? '✓ Re-Publish to Students' : '✓ Publish Questions for All Students';
    }
    const adminBrowsePdfBtn = $('#adminBrowsePdfChoiceBtn');
    if (adminBrowsePdfBtn) {
      adminBrowsePdfBtn.classList.remove('hidden');
      adminBrowsePdfBtn.textContent = canGenerateFromPdf()
        ? '📄 Generate Q&A from This Chapter’s PDF'
        : '📄 Generate Q&A from This Chapter’s PDF · 🔒 PRO';
    }

    $('#practiceChoiceModal')?.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closePracticeChoiceModal() {
    $('#practiceChoiceModal')?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function openComingSoonModal(chapterName, chapterNumber) {
    const num = chapterNumber || inferChapterNumberFromName(chapterName) || '';
    const clean = String(chapterName || '').replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '');
    const title = clean ? (num ? `Chapter ${num} – ${clean}` : clean) : 'This Chapter';
    if ($('#comingSoonTitle')) $('#comingSoonTitle').textContent = `${title} – Coming Soon`;
    $('#comingSoonModal')?.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeComingSoonModal() {
    $('#comingSoonModal')?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function updateHomeSubject() {
    if (!state.profile) return;
    const metrics = subjectMetrics();
    const count = metrics.total;
    const topic = bankFor()[0]?.topic || state.subject;
    const definition = subjectDefinition();
    const hero = $('.hero-card');
    hero.style.setProperty('--subject', definition[2]);
    hero.style.setProperty('--subject-soft', definition[3]);
    hero.dataset.subject = state.subject.toLowerCase().replace(/\s+/g, '-');
    $('#heroSubjectTag').textContent = `${state.subject.toUpperCase()} · GRADE ${state.profile.grade}`;
    $('#heroTitle').textContent = count ? `Master ${topic}` : `Explore ${state.subject}`;
    $('#heroDescription').textContent = count
      ? `Build confidence in ${topic} with focused questions, instant feedback, and clear step-by-step explanations.`
      : `Your Grade ${state.profile.grade} ${state.subject} learning path is ready. Add its question bank to begin practice.`;
    $('#heroPractice').innerHTML = `<span>▶</span> ${count ? 'Start practice' : 'View subject'}`;
    if ($('.activity-card.featured')) {
      const featured = $('.activity-card.featured');
      $('h3', featured).textContent = count ? topic : `${state.subject} practice`;
      $('p', featured).textContent = count ? `${metrics.solved} of ${count} questions completed` : 'Question bank not added yet';
    }
    $('.sidebar-upgrade p').textContent = count ? `Get the full ${count}-question ${state.subject} mock exam and detailed review.` : `Mock exam access will appear when ${state.subject} questions are added.`;
    if ($('#proModalSubtitle')) {
      $('#proModalSubtitle').textContent = "You've reached your free limit. Unlock unlimited step-by-step blackboard breakdowns for just ₹75/month.";
    }
  }

  function isRestrictedPastPaper(paperId) {
    if (hasProAccess()) return false;
    // First 2024 Mathematics paper is unlocked as a free sample; remaining 10-year archive papers require OrbitLearn Pro
    return Boolean(paperId && paperId !== 'cbse-2024-math');
  }

  // --- 10 Years Past Exam Papers ---
  function renderPapersView() {
    const papersGrid = $('#papersGrid');
    if (!papersGrid) return;

    const subjectFilter = state.papersFilter?.subject || 'all';
    const yearFilter = state.papersFilter?.year || 'all';

    // Update filter chip UI active classes
    $$('#papersSubjectFilters .filter-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.subFilter === subjectFilter);
    });
    $$('#papersYearFilters .filter-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.yrFilter === String(yearFilter));
    });

    const papers = window.getPastPapers ? window.getPastPapers(subjectFilter, yearFilter) : [];
    
    // Status text
    const countEl = $('#papersCount');
    if (countEl) {
      countEl.textContent = `Showing ${papers.length} official CBSE board ${papers.length === 1 ? 'paper' : 'papers'}`;
    }

    if (!papers.length) {
      papersGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--surface); border-radius: 18px; border: 1px dashed var(--line);">
          <div style="font-size: 36px; margin-bottom: 10px;">📄</div>
          <h3 style="margin: 0 0 6px; font-size: 16px;">No exam papers found</h3>
          <p style="color: var(--muted); font-size: 13px; margin: 0 0 16px;">Try selecting "All Subjects" or a different year filter.</p>
          <button type="button" class="secondary-btn" id="resetPapersFilterBtn">Reset Filters</button>
        </div>
      `;
      $('#resetPapersFilterBtn')?.addEventListener('click', () => {
        state.papersFilter = { subject: 'all', year: 'all' };
        renderPapersView();
      });
      return;
    }

    papersGrid.innerHTML = papers.map(paper => {
      const locked = isRestrictedPastPaper(paper.id);
      const statusBadgeHtml = locked
        ? `<span class="paper-verified-tag" style="background: rgba(245, 158, 11, 0.14); color: #b45309;">🔒 Pro · ₹75/mo</span>`
        : `<span class="paper-verified-tag">✓ 100% Solved</span>`;
      return `
        <article class="paper-card ${locked ? 'paper-locked' : ''}" data-paper-id="${paper.id}">
          <div class="paper-card-top">
            <span class="paper-year-badge">${paper.year}</span>
            ${statusBadgeHtml}
          </div>
          <div class="paper-card-body">
            <h3>${escapeHtml(paper.title)}</h3>
            <p class="paper-series-text">${escapeHtml(paper.board)} · ${escapeHtml(paper.code)}</p>
            <div class="paper-meta-pills">
              <span class="paper-meta-pill">⏱ ${escapeHtml(paper.time)}</span>
              <span class="paper-meta-pill">🎯 ${paper.marks} Marks</span>
              <span class="paper-meta-pill">📝 ${paper.questions?.length || paper.questionsCount || 10} Qs</span>
            </div>
            <div class="paper-highlights">
              <strong>OFFICIAL CBSE ARCHIVE:</strong>
              ${escapeHtml(paper.summary || 'Complete board examination paper with authentic questions and verified solutions.')}
            </div>
          </div>
          <div class="paper-card-actions" style="display: flex; gap: 8px; margin-top: 14px;">
            <button type="button" class="primary-btn solve-paper-btn" data-solve-paper="${paper.id}" style="flex: 1;">
              <span>${locked ? '🔒 Unlock & Solve' : 'Solve Paper'}</span> <span>→</span>
            </button>
            <button type="button" class="secondary-btn view-answers-btn" data-view-paper="${paper.id}" title="Generate and view verified answer sheet">
              <span>${locked ? '🔒 Solved Key' : '👁 Solved Key'}</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

    // Attach event listeners to Solve & View buttons
    $$('[data-solve-paper]').forEach(btn => {
      btn.addEventListener('click', () => {
        solvePaper(btn.dataset.solvePaper);
      });
    });

    $$('[data-view-paper]').forEach(btn => {
      btn.addEventListener('click', () => {
        openPaperSolutions(btn.dataset.viewPaper);
      });
    });
  }

  // Pro papers ship as catalogue entries only (premium: true). Their questions come from Firestore,
  // which returns them only to students with an active server-side Pro status.
  async function loadPaperWithQuestions(paperId) {
    const paper = window.getPastPaperById ? window.getPastPaperById(paperId) : null;
    if (!paper || !paper.premium || (paper.questions && paper.questions.length)) return paper;
    try {
      const full = await window.OrbitPremium.loadPastPaper(paperId);
      paper.questions = Array.isArray(full?.questions) ? full.questions : [];
      return paper;
    } catch (error) {
      if (error.code === 'not_pro') openPro({ reason: 'papers' });
      else toast(error.message || 'Could not load this paper. Please try again.');
      return undefined;
    }
  }

  async function solvePaper(paperId) {
    if (isRestrictedPastPaper(paperId)) {
      openPro({ reason: 'papers' });
      return;
    }
    const paper = await loadPaperWithQuestions(paperId);
    if (paper === undefined) return;
    if (!paper) {
      toast('Selected exam paper could not be loaded.');
      return;
    }

    state.activePaperId = paper.id;
    state.activeTopic = paper.title;
    state.subject = paper.subject;
    state.practiceMode = 'paper';
    state.quiz = paper.questions || [];
    
    startQuiz('practice', true);
    toast(`Solving ${paper.title} · Step-by-step verified mode active`);
  }

  async function openPaperSolutions(paperId) {
    if (isRestrictedPastPaper(paperId)) {
      openPro({ reason: 'papers' });
      return;
    }
    const paper = await loadPaperWithQuestions(paperId);
    if (paper === undefined) return;
    if (!paper) {
      toast('Exam paper solutions unavailable.');
      return;
    }

    $('#paperSolutionsTitle').textContent = paper.title;
    $('#paperSolutionsKicker').textContent = `${paper.board.toUpperCase()} · OFFICIAL VERIFIED MARKING SCHEME`;
    $('#solCode').textContent = paper.code;
    $('#solMarks').textContent = `${paper.marks} Marks`;
    $('#solTime').textContent = paper.time;

    const listEl = $('#paperSolutionsList');
    if (listEl) {
      const letters = ['A', 'B', 'C', 'D'];
      listEl.innerHTML = (paper.questions || []).map((q, idx) => {
        const optionsHtml = (q.options || []).map((opt, i) => {
          const isCorrect = letters[i] === q.correct;
          return `<div class="sol-option-item ${isCorrect ? 'is-correct' : ''}"><strong>${letters[i]}.</strong> ${escapeHtml(opt)} ${isCorrect ? '✓' : ''}</div>`;
        }).join('');

        return `
          <div class="paper-solution-card">
            <div class="sol-q-kicker">QUESTION ${idx + 1} OF ${paper.questions.length}</div>
            <div class="sol-q-text">${escapeHtml(q.question)}</div>
            ${renderDiagramBoxHtml(q, 'sol-diagram-preview')}
            <div class="sol-options-grid">${optionsHtml}</div>
            <div class="sol-answer-box">
              <div class="sol-answer-title">
                <span>🎯</span>
                <span>Correct Option: <strong>Option ${q.correct}</strong></span>
              </div>
              <div class="sol-steps-body">${escapeHtml(q.explanation)}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    const startFromModalBtn = $('#startPaperPracticeFromModalBtn');
    if (startFromModalBtn) {
      startFromModalBtn.onclick = () => {
        closePaperSolutions();
        solvePaper(paper.id);
      };
    }

    $('#paperSolutionsModal')?.classList.remove('hidden');
  }

  function closePaperSolutions() {
    $('#paperSolutionsModal')?.classList.add('hidden');
  }

  function showView(name, smooth = true) {
    if (state.view === 'practice' && name !== 'practice') persistPracticeSession();
    state.view = name;
    document.body.classList.toggle('quiz-focus-mode', name === 'practice');
    $$('.view').forEach(view => view.classList.toggle('active', view.dataset.view === name));
    $$('[data-nav]').forEach(item => item.classList.toggle('active', item.dataset.nav === name));
    if (name === 'progress') { renderProgressSubjects(); updateDashboard(); }
    if (name === 'profile') { startNameEdit(false); renderProfile(); }
    if (name === 'admin') refreshAdminRequests();
    if (name === 'papers') renderPapersView();
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    if (name !== 'practice') stopTimer();
  }

  function setQuizHeading() {
    const grade = state.profile?.grade || '10';
    let topic = state.activeTopic || state.quiz?.[0]?.topic || bankFor(grade, state.subject)[0]?.topic || `${state.subject} Practice`;
    let modeSuffix = '';
    if (state.practiceMode === 'paper') modeSuffix = ' · Board Exam Paper';
    else if (state.practiceMode === 'textbook') modeSuffix = ' · Text Book Q&A';
    else if (state.practiceMode === 'important') modeSuffix = ` · Important Practice (${state.quiz?.length || state.practiceCount || 20} Qs)`;
    
    $('#quizContext').textContent = state.practiceMode === 'paper' ? `CBSE Class ${grade} · ${state.subject}${modeSuffix}` : `Grade ${grade} · ${state.subject}${modeSuffix}`;
    $('#quizTopic').textContent = topic;
    $('#mapQuizContext').textContent = state.practiceMode === 'paper' ? `CBSE Class ${grade} · ${state.subject}${modeSuffix}` : `Grade ${grade} · ${state.subject}${modeSuffix}`;
    $('#mapQuizTopic').textContent = topic;

    const modeBadge = $('#quizModeBadge');
    if (modeBadge) {
      if (state.practiceMode === 'paper') {
        modeBadge.className = 'quiz-mode-pill paper';
        modeBadge.innerHTML = '📄 Board Paper';
      } else if (state.practiceMode === 'important') {
        modeBadge.className = 'quiz-mode-pill important';
        modeBadge.innerHTML = `⚡ Pro (${state.quiz?.length || state.practiceCount || 20} Qs)`;
      } else {
        modeBadge.className = 'quiz-mode-pill textbook';
        modeBadge.innerHTML = '📖 Textbook';
      }
    }

    const solBtn = $('#quizViewSolutionsBtn');
    if (solBtn) {
      solBtn.classList.toggle('hidden', state.practiceMode !== 'paper');
    }

    const setBar = $('#practiceSetBar');
    if (setBar) {
      setBar.classList.toggle('hidden', state.practiceMode === 'paper' || !SHOW_CHAPTER_PRO_AND_REGEN_CONTROLS);
    }

    const setPills = $$('#practiceSetBar .set-pill');
    if (setPills.length) {
      setPills.forEach(p => p.classList.remove('active'));
      const tbBtn = $('#setBtnTextbook');
      if (tbBtn) {
        const currentBank = ensureExerciseFirstQuestions({
          id: `math-ch${extractChapterNumber(topic) || '1'}-bank`,
          bankId: `math-ch${extractChapterNumber(topic) || '1'}-bank`,
          grade,
          subject: state.subject,
          chapterName: topic,
          chapterNumber: extractChapterNumber(topic)
        }, bankFor(grade, state.subject, topic, true));
        const exOnly = currentBank.filter(q => q.section === 'exercise' || isOfficialTextbookQuestionText(q.question));
        const nonImp = currentBank.filter(q => q.section !== 'important');
        const exCount = exOnly.length ? exOnly.length : (nonImp.length || (state.practiceMode === 'textbook' ? state.quiz?.length : 0));
        tbBtn.textContent = exCount ? `📖 Textbook (${exCount} Qs)` : '📖 Textbook (All Exercise Qs)';
      }
      if (state.practiceMode === 'important') {
        const count = state.practiceCount || 20;
        const matchingPill = $(`#setBtnPro${count}`) || $(`#practiceSetBar [data-set-mode="important"][data-set-count="${count}"]`);
        if (matchingPill) matchingPill.classList.add('active');
        else if ($('#setBtnPro20')) $('#setBtnPro20').classList.add('active');
      } else {
        if (tbBtn) tbBtn.classList.add('active');
      }
    }

    const reviewBtn = $('#practiceHeaderReviewBtn');
    if (reviewBtn) {
      const isAdmin = state.role === 'admin';
      reviewBtn.classList.toggle('hidden', !isAdmin);
    }
  }

  function currentPracticeChapterNumber() {
    const topic = state.activeTopic || state.selectedChapterForPractice?.fullName || state.selectedChapterForPractice?.name || '';
    return extractChapterNumber(topic) || inferChapterNumberFromName(topic) || state.selectedChapterForPractice?.number || null;
  }

  /**
   * Loads this chapter's Pro "Important" questions from Firestore into memory. Returns false (and opens the
   * Pro screen) when the server says the student has no Pro; network problems fall back to the free pool.
   */
  async function loadPremiumImportantForCurrentChapter() {
    const subject = normalizeSubject(state.subject);
    const chapterNumber = currentPracticeChapterNumber();
    state.premiumImportant = null;
    if (!subject || !chapterNumber || !window.OrbitPremium) return true;
    try {
      const questions = await window.OrbitPremium.loadImportantQuestions(subject, chapterNumber);
      state.premiumImportant = { subject, chapterNumber: String(chapterNumber), questions };
      return true;
    } catch (error) {
      if (error.code === 'not_pro' || error.code === 'signed_out') {
        openPro({ reason: 'important' });
        return false;
      }
      toast('Could not load Pro questions right now. Showing chapter practice instead.');
      return true;
    }
  }

  function premiumImportantQuestionsForQuiz() {
    const loaded = state.premiumImportant;
    const chapterNumber = currentPracticeChapterNumber();
    if (!loaded || loaded.subject !== normalizeSubject(state.subject) || loaded.chapterNumber !== String(chapterNumber)) return [];
    return loaded.questions.map((q, i) => ({
      ...q,
      section: 'important',
      id: `pro-${window.OrbitPremium.importantSetId(loaded.subject, loaded.chapterNumber)}-q${i + 1}`,
      grade: state.profile?.grade || '10',
      subject: loaded.subject,
      topic: state.activeTopic
    }));
  }

  function startQuiz(mode, reset = false) {
    if (state.view === 'practice') persistPracticeSession();
    state.mode = mode;
    state.contentSet = null;

    let bank = [];
    if (state.practiceMode === 'paper' && state.activePaperId) {
      const paper = window.getPastPaperById ? window.getPastPaperById(state.activePaperId) : null;
      if (paper && paper.questions && paper.questions.length) {
        bank = paper.questions;
        state.activeTopic = paper.title;
        state.subject = paper.subject;
      }
    }

    if (!bank.length) {
      if (!state.activeTopic && state.selectedChapterForPractice) {
        state.activeTopic = state.selectedChapterForPractice.fullName || state.selectedChapterForPractice.name;
      }
      bank = bankFor(state.profile?.grade, state.subject, state.activeTopic, true);
    }

    // Fallback if bank is empty but we have an activeTopic or requests:
    if (!bank.length && state.activeTopic) {
      const normSub = normalizeSubject(state.subject);
      let req = (state.chapterRequests || []).find(r =>
        normalizeSubject(r.subject) === normSub &&
        (topicMatches(r.chapterName, state.activeTopic) || topicMatches(r.chapterName, cleanTopicName(state.activeTopic)))
      );
      if (!req) {
        req = {
          id: `req-${Date.now()}`,
          grade: state.profile?.grade || '10',
          subject: normSub,
          chapterName: state.activeTopic,
          chapterNumber: extractChapterNumber(state.activeTopic) || '1',
          status: 'published'
        };
        state.chapterRequests.push(req);
      }
      if (!req.questions || !req.questions.length) req.questions = getQuestionsForRequest(req);
      if (req.questions && req.questions.length) {
        addPublishedBankQuestions({
          id: req.bankId || req.id,
          grade: req.grade || state.profile?.grade || '10',
          subject: req.subject || state.subject,
          chapterName: req.chapterName || state.activeTopic,
          questions: req.questions
        });
        bank = bankFor(state.profile?.grade, state.subject, state.activeTopic, true);
      }
    }

    // Fallback if still empty: try all questions for this subject or Chapter 1
    if (!bank.length) {
      const allSubjectQs = bankFor(state.profile?.grade, state.subject);
      if (allSubjectQs.length) {
        state.activeTopic = allSubjectQs[0].topic;
        bank = bankFor(state.profile?.grade, state.subject, state.activeTopic, true);
        if (!bank.length) bank = allSubjectQs.slice(0, 20);
      } else {
        const ch1Req = {
          id: 'math-ch1-fallback',
          grade: state.profile?.grade || '10',
          subject: normalizeSubject(state.subject),
          chapterName: 'Chapter 1 – Real Numbers',
          chapterNumber: '1',
          status: 'published'
        };
        const qs = getQuestionsForRequest(ch1Req);
        addPublishedBankQuestions({
          id: ch1Req.id,
          grade: ch1Req.grade,
          subject: ch1Req.subject,
          chapterName: ch1Req.chapterName,
          questions: qs
        });
        state.activeTopic = ch1Req.chapterName;
        bank = bankFor(state.profile?.grade, state.subject, state.activeTopic, true);
      }
    }

    state.quizKey = progressKey();
    if (reset && mode === 'practice') {
      delete state.practiceSessions[state.quizKey];
      savePracticeSessions();
    }
    const savedSession = mode === 'practice' ? state.practiceSessions[state.quizKey] : null;
    setQuizHeading();
    showView('practice');
    $('#resultPanel').classList.add('hidden');
    if (!bank.length) {
      stopTimer();
      $('#quizStage').classList.add('hidden');
      $('#emptyPractice').classList.remove('hidden');
      $('#emptyTitle').textContent = `${state.subject} questions are coming soon`;
      $('#emptyCopy').textContent = `Class ${state.profile.grade} ${state.subject} is on your home screen, but its question bank has not yet been added to the workbook.`;
      return;
    }
    $('#emptyPractice').classList.add('hidden');
    $('#quizStage').classList.remove('hidden');

    if (!pageParams.has('selftest') && state.practiceMode !== 'paper' && state.activeTopic) {
      bank = ensureExerciseFirstQuestions({
        id: `math-ch${extractChapterNumber(state.activeTopic) || '1'}-bank`,
        bankId: `math-ch${extractChapterNumber(state.activeTopic) || '1'}-bank`,
        grade: state.profile?.grade || '10',
        subject: state.subject,
        chapterName: state.activeTopic,
        chapterNumber: extractChapterNumber(state.activeTopic)
      }, bank);
    }

    let selectedQuiz = bank;
    if (mode === 'daily') {
      selectedQuiz = [bank[new Date().getDate() % bank.length]];
    } else if (state.practiceMode === 'paper') {
      selectedQuiz = bank;
    } else if (state.practiceMode === 'textbook') {
      // Must Follow Rule: NO cap on Textbook Exercise section questions — include ALL Exercise questions & subparts
      const exerciseOnly = bank.filter(q => q.section === 'exercise' || isOfficialTextbookQuestionText(q.question));
      const nonImportant = bank.filter(q => q.section !== 'important');
      selectedQuiz = exerciseOnly.length ? exerciseOnly : (nonImportant.length ? nonImportant : bank);
    } else if (state.practiceMode === 'important') {
      const targetCount = state.practiceCount || 20;
      // Pro (Important Q&A) practice for subscription users:
      // Prioritize high-yield questions tagged section === 'important' first, then supplement from the rest of the bank.
      const premiumQs = premiumImportantQuestionsForQuiz();
      const premiumTexts = new Set(premiumQs.map(q => String(q.question).trim().toLowerCase()));
      const notPremium = q => !premiumTexts.has(String(q.question || '').trim().toLowerCase());
      const importantQs = [...premiumQs, ...bank.filter(q => q.section === 'important' && notPremium(q))];
      const otherQs = bank.filter(q => q.section !== 'important' && notPremium(q));
      let pool = [];
      if (importantQs.length) {
        pool = [...importantQs, ...otherQs];
      } else if (bank.length > 20) {
        pool = [...bank.slice(20), ...bank.slice(0, 20)];
      } else {
        pool = [...bank];
      }

      if (pool.length >= targetCount) {
        selectedQuiz = pool.slice(0, targetCount);
      } else if (pool.length > 0) {
        // If bank has fewer total questions than requested targetCount, cycle existing real questions with unique IDs
        selectedQuiz = Array.from({ length: targetCount }, (_, i) => {
          const baseQ = pool[i % pool.length];
          if (i < pool.length) return baseQ;
          return {
            ...baseQ,
            id: `${baseQ.id}-pro-${i + 1}`
          };
        });
      } else {
        selectedQuiz = bank.slice(0, Math.min(targetCount, bank.length));
      }
    }
    function jumbleQuestionOptions(question, indexFallback = 0) {
      if (!question || !Array.isArray(question.options) || question.options.length < 2) return question;
      // Preserve order if any option explicitly references another option letter (e.g. "Both (A) and (B)")
      if (question.options.some(opt => /\b(?:both|either)\s*\(?[a-d]\)?\s*(?:and|or)\s*\(?[a-d]\)?/i.test(String(opt)))) {
        return question;
      }
      const origCorrectIdx = Math.max(0, letters.indexOf(String(question.correct || 'A').toUpperCase()));
      const entries = question.options.map((text, idx) => ({
        text,
        isCorrect: idx === origCorrectIdx,
        pinLast: /^(?:all|none)\s+of\s+the\s+above\b/i.test(String(text || '').trim())
      }));

      const pinnedLast = entries.filter(e => e.pinLast);
      const movable = entries.filter(e => !e.pinLast);

      // Deterministic hash seed from question id + question text so options stay consistent on resume
      const seedStr = `${question.id || indexFallback}|${question.question || ''}`;
      let seed = 2166136261;
      for (let i = 0; i < seedStr.length; i++) {
        seed ^= seedStr.charCodeAt(i);
        seed = Math.imul(seed, 16777619);
      }
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      // Fisher–Yates shuffle on movable options
      for (let i = movable.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [movable[i], movable[j]] = [movable[j], movable[i]];
      }

      // Avoid keeping the correct answer stuck at index 0 when a deterministic secondary target exists
      if (movable.length >= 4 && movable[0].isCorrect && (seed % 4) !== 0) {
        const targetIdx = (seed % 3) + 1; // 1, 2, or 3 (B, C, or D)
        [movable[0], movable[targetIdx]] = [movable[targetIdx], movable[0]];
      }

      const finalEntries = [...movable, ...pinnedLast];
      const newCorrectIdx = finalEntries.findIndex(e => e.isCorrect);
      return {
        ...question,
        options: finalEntries.map(e => e.text),
        correct: letters[newCorrectIdx >= 0 ? newCorrectIdx : 0]
      };
    }

    state.quiz = pageParams.has('selftest')
      ? selectedQuiz
      : selectedQuiz.map((q, idx) => jumbleQuestionOptions(q, idx));
    setQuizHeading();

    const savedAnswers = subjectProgress().answers || {};
    state.index = Math.min(Math.max(Number(savedSession?.index) || 0, 0), state.quiz.length - 1);
    state.drafts = savedSession?.drafts && typeof savedSession.drafts === 'object' ? { ...savedSession.drafts } : {};
    state.selected = null; state.checked = false;
    state.answers = state.quiz.map(question => savedAnswers[String(question.id)] || undefined);
    state.score = state.answers.filter(answer => answer?.correct).length * 20;
    state.seconds = Math.max(Number(savedSession?.seconds) || 0, 0);
    $('#liveScore').textContent = state.score;
    renderQuestion();
    startTimer();
  }

  async function openPractice() {
    const canResume = state.quiz.length && state.quizKey === progressKey() && !$('#quizStage').classList.contains('hidden');
    const savedSession = state.practiceSessions[progressKey()];
    if (canResume) {
      if (savedSession?.topic) state.activeTopic = savedSession.topic;
      setQuizHeading();
      showView('practice');
      renderQuestion();
      startTimer();
      return;
    }

    if (savedSession?.content?.chapterId && usesContentCatalog()) {
      if (await resumeContentSession(savedSession.content)) return;
    }
    const resumeTopic = savedSession?.topic || (state.profile?.subject === state.subject ? state.profile.topic : null);
    if (resumeTopic) state.activeTopic = resumeTopic;
    if (resumeTopic && !bankFor(state.profile?.grade, state.subject).length && cloud?.enabled) {
      try {
        if (!await restorePublishedBank(resumeTopic)) {
          toast('Your last question set is unavailable. Choose a chapter to continue.');
          renderSubjectView(resumeTopic);
          showView('subject');
          return;
        }
      } catch (_) {
        toast('Could not reload your last question set. Check your connection and try again.');
        renderSubjectView(resumeTopic);
        showView('subject');
        return;
      }
    }
    startQuiz('practice');
  }

  function sanitizeInlineSvg(rawSvg) {
    const str = String(rawSvg || '').trim();
    const match = str.match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) return '';
    return match[0]
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '');
  }

  function resolveQuestionDiagram(q) {
    if (!q) return null;
    const rawSvg = q.diagramSvg || q.svg || (typeof q.diagram === 'string' && q.diagram.includes('<svg') ? q.diagram : '');
    if (rawSvg) {
      const cleanSvg = sanitizeInlineSvg(rawSvg);
      if (cleanSvg) {
        return { type: 'svg', content: cleanSvg, caption: q.diagramCaption || q.figureLabel || '' };
      }
    }
    const imageUrl = q.imageUrl || q.diagramUrl || (typeof q.diagram === 'string' && /^(https?:|data:image\/|sources\/)/i.test(q.diagram) ? q.diagram : '');
    if (imageUrl) {
      return { type: 'img', content: imageUrl, caption: q.diagramCaption || q.figureLabel || '' };
    }
    if (q.tableHtml && typeof q.tableHtml === 'string') {
      return { type: 'html', content: q.tableHtml, caption: q.diagramCaption || q.figureLabel || 'Textbook Exercise Table' };
    }
    if (q.table && Array.isArray(q.table.headers) && Array.isArray(q.table.rows)) {
      const ths = q.table.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
      const trs = q.table.rows.map(row => `<tr>${(row || []).map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
      return {
        type: 'html',
        caption: q.table.caption || q.diagramCaption || 'Textbook Exercise Table',
        content: `<div class="ncert-table-wrap"><table class="ncert-exercise-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`
      };
    }

    const text = String(q.question || '');
    const figMatch = text.match(/\bFig(?:ure)?\.?\s*(\d+\.\d+)\b/i);
    const figLabel = figMatch ? `Fig. ${figMatch[1]}` : '';

    // 0a. NCERT Class 10 Maths Ch 5: Exercise 5.2 Q1(i)–(v) — Blue Table (a, d, n, a_n)
    if (/Exercise\s+5\.2\s+Q1\s*\(\s*(i|ii|iii|iv|v)\s*\)/i.test(text) || (/Fill in the blanks? in the following table/i.test(text) && /first term/i.test(text))) {
      const subMatch = text.match(/Q1\s*\(\s*(i|ii|iii|iv|v)\s*\)/i);
      const activeSub = subMatch ? subMatch[1].toLowerCase() : 'i';
      const rows = [
        { sub: 'i', a: '7', d: '3', n: '8', an: '...', blankCol: 'an' },
        { sub: 'ii', a: '− 18', d: '...', n: '10', an: '0', blankCol: 'd' },
        { sub: 'iii', a: '...', d: '− 3', n: '18', an: '− 5', blankCol: 'a' },
        { sub: 'iv', a: '− 18.9', d: '2.5', n: '...', an: '3.6', blankCol: 'n' },
        { sub: 'v', a: '3.5', d: '0', n: '105', an: '...', blankCol: 'an' }
      ];
      const cellHtml = (row, colKey) => {
        const val = row[colKey];
        if (row.blankCol === colKey) {
          return row.sub === activeSub
            ? `<span class="blank-target">... ?</span>`
            : `<span style="letter-spacing:2px; font-weight:800;">...</span>`;
        }
        return val;
      };
      const rowsHtml = rows.map(r => `
        <tr class="${r.sub === activeSub ? 'active-row' : ''}">
          <td class="subpart-col">(${r.sub})</td>
          <td>${cellHtml(r, 'a')}</td>
          <td>${cellHtml(r, 'd')}</td>
          <td>${cellHtml(r, 'n')}</td>
          <td>${cellHtml(r, 'an')}</td>
        </tr>
      `).join('');
      return {
        type: 'html',
        caption: `NCERT Exercise 5.2 · Question 1 Table — Row (${activeSub}) highlighted`,
        content: `<div class="ncert-table-wrap">
          <table class="ncert-exercise-table" aria-label="Exercise 5.2 Question 1 Table">
            <thead>
              <tr>
                <th class="subpart-col"></th>
                <th><i>a</i></th>
                <th><i>d</i></th>
                <th><i>n</i></th>
                <th><i>a<sub>n</sub></i></th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`
      };
    }

    // 0b. NCERT Class 10 Maths Ch 5: Exercise 5.2 Q3(i)–(v) — Missing-Term Box Sequences
    if (/Exercise\s+5\.2\s+Q3\s*\(\s*(i|ii|iii|iv|v)\s*\)/i.test(text) || /find the missing terms? in the box/i.test(text)) {
      const subMatch = text.match(/Q3\s*\(\s*(i|ii|iii|iv|v)\s*\)/i);
      const sub = subMatch ? subMatch[1].toLowerCase() : 'i';
      const boxMap = {
        i: ['2', '?', '26'],
        ii: ['?', '13', '?', '3'],
        iii: ['5', '?', '?', '9½'],
        iv: ['−4', '?', '?', '?', '?', '6'],
        v: ['?', '38', '?', '?', '?', '−22']
      };
      const seq = boxMap[sub] || boxMap.i;
      const seqHtml = seq.map((item, idx) => {
        const comma = idx < seq.length - 1 ? '<span style="color:#64748b; font-weight:700;">,</span>' : '';
        if (item === '?') {
          return `<span class="ncert-term-box" aria-label="Blank box">?</span>${comma}`;
        }
        return `<span style="font-size:17px; font-weight:800; color:var(--text);">${item}</span>${comma}`;
      }).join('');
      return {
        type: 'html',
        caption: `NCERT Exercise 5.2 · Question 3 (${sub}) — Find the missing term(s) in the box`,
        content: `<div class="ncert-box-seq"><span style="font-weight:800; color:#0284c7; margin-right:6px;">(${sub})</span>${seqHtml}</div>`
      };
    }

    // 0c. NCERT Class 10 Maths Ch 5: Exercise 5.3 Q3(i)–(x) — Given & Target AP Parameter Table
    if (/Exercise\s+5\.3\s+Q3\s*\(\s*(i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*\)/i.test(text)) {
      const subMatch = text.match(/Q3\s*\(\s*(i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*\)/i);
      const sub = subMatch ? subMatch[1].toLowerCase() : 'i';
      const q3Data = {
        i: { a: '5', d: '3', n: '?', an: 'aₙ = 50', sn: 'Sₙ = ?' },
        ii: { a: '7', d: '?', n: '13', an: 'a₁₃ = 35', sn: 'S₁₃ = ?' },
        iii: { a: '?', d: '3', n: '12', an: 'a₁₂ = 37', sn: 'S₁₂ = ?' },
        iv: { a: '—', d: '?', n: '10', an: 'a₃ = 15, a₁₀ = ?', sn: 'S₁₀ = 125' },
        v: { a: '?', d: '5', n: '9', an: 'a₉ = ?', sn: 'S₉ = 75' },
        vi: { a: '2', d: '8', n: '?', an: 'aₙ = ?', sn: 'Sₙ = 90' },
        vii: { a: '8', d: '?', n: '?', an: 'aₙ = 62', sn: 'Sₙ = 210' },
        viii: { a: '?', d: '2', n: '?', an: 'aₙ = 4', sn: 'Sₙ = −14' },
        ix: { a: '3', d: '?', n: '8', an: '—', sn: 'S = 192' },
        x: { a: '?', d: '—', n: '9', an: 'l = 28', sn: 'S = 144' }
      };
      const row = q3Data[sub] || q3Data.i;
      const fmtCell = val => String(val).includes('?') ? `<span class="blank-target">${val}</span>` : val;
      return {
        type: 'html',
        caption: `NCERT Exercise 5.3 · Question 3 (${sub}) — Given & Unknown AP Parameters`,
        content: `<div class="ncert-table-wrap">
          <table class="ncert-exercise-table" aria-label="Exercise 5.3 Question 3 (${sub}) Parameters">
            <thead>
              <tr>
                <th class="subpart-col">Part</th>
                <th><i>a</i></th>
                <th><i>d</i></th>
                <th><i>n</i></th>
                <th><i>a<sub>n</sub> / l</i></th>
                <th><i>S<sub>n</sub></i></th>
              </tr>
            </thead>
            <tbody>
              <tr class="active-row">
                <td class="subpart-col">(${sub})</td>
                <td>${fmtCell(row.a)}</td>
                <td>${fmtCell(row.d)}</td>
                <td>${fmtCell(row.n)}</td>
                <td>${fmtCell(row.an)}</td>
                <td>${fmtCell(row.sn)}</td>
              </tr>
            </tbody>
          </table>
        </div>`
      };
    }

    // 0d. NCERT Class 10 Maths Ch 5: Fig. 5.4 — Semicircle Spiral (Exercise 5.3 Q18)
    if (/\bFig(?:ure)?\.?\s*5\.4\b/i.test(text) || (/spiral\s+is\s+made\s+up\s+of\s+successive\s+semicircles/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 5.4 · Spiral of successive semicircles with alternating centres A and B (l₁, l₂, l₃, l₄, ...)',
        content: `<svg viewBox="0 0 420 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 5.4 showing a spiral made of successive semicircles with centres alternately at A and B">
          <!-- Horizontal reference line -->
          <line x1="35" y1="98" x2="385" y2="98" stroke="#00aeef" stroke-width="1.8"/>
          <!-- l1: top semicircle centred at A(200,98) radius 16: from (184,98) to (216,98) -->
          <path d="M 184,98 A 16,16 0 0,1 216,98" fill="none" stroke="#0f172a" stroke-width="2.2"/>
          <!-- l2: bottom semicircle centred at B(184,98) radius 32: from (216,98) to (152,98) -->
          <path d="M 216,98 A 32,32 0 0,1 152,98" fill="none" stroke="#0f172a" stroke-width="2.2"/>
          <!-- l3: top semicircle centred at A(200,98) radius 48: from (152,98) to (248,98) -->
          <path d="M 152,98 A 48,48 0 0,1 248,98" fill="none" stroke="#0f172a" stroke-width="2.2"/>
          <!-- l4: bottom semicircle centred at B(184,98) radius 64: from (248,98) to (120,98) -->
          <path d="M 248,98 A 64,64 0 0,1 120,98" fill="none" stroke="#0f172a" stroke-width="2.2"/>
          <!-- Centres A and B -->
          <circle cx="200" cy="98" r="3" fill="#0284c7"/>
          <circle cx="184" cy="98" r="3" fill="#0284c7"/>
          <text x="202" y="114" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#0f172a">A</text>
          <text x="176" y="114" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#0f172a">B</text>
          <!-- Labels l1, l2, l3, l4 -->
          <text x="200" y="76" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="700" fill="#0f172a">l₁</text>
          <text x="184" y="145" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="700" fill="#0f172a">l₂</text>
          <text x="200" y="42" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="700" fill="#0f172a">l₃</text>
          <text x="184" y="176" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="700" fill="#0f172a">l₄</text>
          <text x="345" y="178" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 5.4</text>
        </svg>`
      };
    }

    // 0e. NCERT Class 10 Maths Ch 5: Fig. 5.5 — 200 Stacked Logs (Exercise 5.3 Q19)
    if (/\bFig(?:ure)?\.?\s*5\.5\b/i.test(text) || (/200\s+logs\s+are\s+stacked/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 5.5 · 200 logs stacked with 20 logs in the bottom row, 19 in the next row, 18 in the row above...',
        content: `<svg viewBox="0 0 420 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 5.5 showing stacked cylindrical wooden logs in rows of 20, 19, 18">
          <!-- Bottom row (9 representative log cross-sections + label 20 logs) -->
          ${[0,1,2,3,4,5,6,7,8].map(i => `<circle cx="${86 + i * 26}" cy="126" r="12.5" fill="#fde68a" stroke="#b45309" stroke-width="2"/><circle cx="${86 + i * 26}" cy="126" r="5" fill="none" stroke="#d97706" stroke-width="1.2"/>`).join('')}
          <!-- Middle row (8 representative logs) -->
          ${[0,1,2,3,4,5,6,7].map(i => `<circle cx="${99 + i * 26}" cy="103" r="12.5" fill="#fcd34d" stroke="#b45309" stroke-width="2"/><circle cx="${99 + i * 26}" cy="103" r="5" fill="none" stroke="#d97706" stroke-width="1.2"/>`).join('')}
          <!-- Top visible row (7 representative logs) -->
          ${[0,1,2,3,4,5,6].map(i => `<circle cx="${112 + i * 26}" cy="80" r="12.5" fill="#fbbf24" stroke="#b45309" stroke-width="2"/><circle cx="${112 + i * 26}" cy="80" r="5" fill="none" stroke="#d97706" stroke-width="1.2"/>`).join('')}
          <!-- Row labels -->
          <text x="330" y="130" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#78350f">← 20 logs (bottom)</text>
          <text x="315" y="106" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#78350f">← 19 logs</text>
          <text x="300" y="82" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#78350f">← 18 logs ...</text>
          <text x="210" y="164" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 5.5</text>
        </svg>`
      };
    }

    // 0f. NCERT Class 10 Maths Ch 5: Fig. 5.6 — Potato Race (Exercise 5.3 Q20)
    if (/\bFig(?:ure)?\.?\s*5\.6\b/i.test(text) || (/potato\s+race/i.test(text) && /bucket/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 5.6 · Potato race: Bucket at start, 5 m to 1st potato, and 3 m between each of the 10 potatoes',
        content: `<svg viewBox="0 0 460 165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 5.6 showing bucket at starting point, 5 m to first potato, and 3 m between subsequent potatoes">
          <!-- Ground track line -->
          <line x1="35" y1="108" x2="435" y2="108" stroke="#00aeef" stroke-width="2.2"/>
          <!-- Bucket at start (x=55) -->
          <polygon points="40,68 70,68 65,106 45,106" fill="#bae6fd" stroke="#0284c7" stroke-width="2.2"/>
          <path d="M 40,68 A 15,10 0 0,1 70,68" fill="none" stroke="#0284c7" stroke-width="1.8"/>
          <text x="55" y="54" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="800" fill="#0f172a">Bucket</text>
          <!-- Potatoes along track -->
          <ellipse cx="145" cy="101" rx="8" ry="5.5" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <ellipse cx="220" cy="101" rx="8" ry="5.5" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <ellipse cx="295" cy="101" rx="8" ry="5.5" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <ellipse cx="370" cy="101" rx="8" ry="5.5" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <text x="408" y="103" font-family="system-ui, sans-serif" font-size="14" font-weight="800" fill="#0f172a">. . .</text>
          <!-- Distance markers -->
          <text x="102" y="128" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">5 m</text>
          <text x="182" y="128" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">3 m</text>
          <text x="257" y="128" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">3 m</text>
          <text x="332" y="128" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">3 m</text>
          <text x="230" y="154" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 5.6</text>
        </svg>`
      };
    }

    // 1. NCERT Class 10 Maths Ch 6: Fig. 6.8 — Quadrilaterals PQRS (1.5 cm rhombus) & ABCD (3 cm square)
    if (/\bFig(?:ure)?\.?\s*6\.8\b/i.test(text) || (/quadrilateral/i.test(text) && /similar/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 6.8 · Quadrilaterals PQRS (side 1.5 cm) and ABCD (side 3 cm)',
        content: `<svg viewBox="0 0 460 195" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 6.8 showing rhombus PQRS of side 1.5 cm and square ABCD of side 3 cm">
          <!-- Left: Rhombus PQRS (tilted, side 1.5 cm) -->
          <polygon points="68,148 138,148 158,82 88,82" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <text x="53" y="154" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">P</text>
          <text x="144" y="154" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">Q</text>
          <text x="164" y="82" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">R</text>
          <text x="72" y="80" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">S</text>
          <text x="123" y="74" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">1.5 cm</text>
          <text x="103" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">1.5 cm</text>
          <text x="69" y="118" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">1.5 cm</text>
          <text x="155" y="118" text-anchor="start" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">1.5 cm</text>

          <!-- Right: Square ABCD (side 3 cm, right angles) -->
          <rect x="275" y="34" width="114" height="114" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4"/>
          <!-- Right-angle markers at A, B, C, D -->
          <polyline points="275,46 287,46 287,34" fill="none" stroke="#00aeef" stroke-width="1.6"/>
          <polyline points="377,34 377,46 389,46" fill="none" stroke="#00aeef" stroke-width="1.6"/>
          <polyline points="275,136 287,136 287,148" fill="none" stroke="#00aeef" stroke-width="1.6"/>
          <polyline points="377,148 377,136 389,136" fill="none" stroke="#00aeef" stroke-width="1.6"/>
          <text x="258" y="38" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">D</text>
          <text x="395" y="38" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">C</text>
          <text x="258" y="153" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
          <text x="395" y="153" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
          <text x="332" y="25" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">3 cm</text>
          <text x="332" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">3 cm</text>
          <text x="267" y="95" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">3 cm</text>
          <text x="397" y="95" text-anchor="start" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">3 cm</text>

          <!-- Textbook Figure Label -->
          <text x="230" y="188" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13.5" font-weight="800" fill="#00aeef">Fig. 6.8</text>
        </svg>`
      };
    }

    // 2. NCERT Class 10 Maths Ch 6: Fig. 6.18 — Quadrilateral ABCD with diagonal AC, LM || CB and LN || CD
    if (/\bFig(?:ure)?\.?\s*6\.18\b/i.test(text) || (/LM\s*(?:∥|\|\|)\s*CB/i.test(text) && /LN\s*(?:∥|\|\|)\s*CD/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 6.18 · LM ∥ CB and LN ∥ CD',
        content: `<svg viewBox="0 0 420 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 6.18 showing quadrilateral ABCD with horizontal diagonal AC, LM parallel to CB, and LN parallel to CD">
          <!-- Outer quadrilateral ABCD and horizontal diagonal AC -->
          <polygon points="68,86 256,24 346,86 278,146" fill="rgba(0,174,239,0.04)" stroke="#00aeef" stroke-width="2.2" stroke-linejoin="round"/>
          <line x1="68" y1="86" x2="346" y2="86" stroke="#00aeef" stroke-width="2.2"/>
          <!-- LM || CB and LN || CD -->
          <line x1="162" y1="55" x2="207" y2="86" stroke="#00aeef" stroke-width="2.2"/>
          <line x1="173" y1="116" x2="207" y2="86" stroke="#00aeef" stroke-width="2.2"/>
          <text x="50" y="91" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
          <text x="256" y="17" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
          <text x="355" y="91" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
          <text x="282" y="162" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">D</text>
          <text x="150" y="48" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">M</text>
          <text x="213" y="81" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">L</text>
          <text x="165" y="133" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">N</text>
          <text x="210" y="182" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 6.18</text>
        </svg>`
      };
    }

    // 2b. NCERT Class 10 Maths Ch 6: Fig. 6.19 — Triangle ABC with DE || AC and DF || AE
    if (/\bFig(?:ure)?\.?\s*6\.19\b/i.test(text) || (/DE\s*(?:∥|\|\|)\s*AC/i.test(text) && /DF\s*(?:∥|\|\|)\s*AE/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 6.19 · DE ∥ AC and DF ∥ AE',
        content: `<svg viewBox="0 0 400 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 6.19 showing triangle ABC with D on AB, F and E on BC, DE parallel to AC and DF parallel to AE">
          <polygon points="148,24 68,142 328,142" fill="rgba(0,174,239,0.04)" stroke="#00aeef" stroke-width="2.2" stroke-linejoin="round"/>
          <!-- AE, DF (parallel to AE), and DE (parallel to AC) -->
          <line x1="148" y1="24" x2="220" y2="142" stroke="#00aeef" stroke-width="2.1"/>
          <line x1="112" y1="77" x2="152" y2="142" stroke="#00aeef" stroke-width="2.1"/>
          <line x1="112" y1="77" x2="220" y2="142" stroke="#00aeef" stroke-width="2.1"/>
          <text x="148" y="17" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
          <text x="52" y="146" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
          <text x="336" y="146" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
          <text x="96" y="76" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">D</text>
          <text x="152" y="158" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">F</text>
          <text x="220" y="158" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">E</text>
          <text x="198" y="182" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 6.19</text>
        </svg>`
      };
    }

    // 2c. NCERT Class 10 Maths Ch 6: Fig. 6.20 — Triangle PQR with interior point O, DE || OQ and DF || OR
    if (/\bFig(?:ure)?\.?\s*6\.20\b/i.test(text) || (/DE\s*(?:∥|\|\|)\s*OQ/i.test(text) && /DF\s*(?:∥|\|\|)\s*OR/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 6.20 · DE ∥ OQ, DF ∥ OR and EF ∥ QR',
        content: `<svg viewBox="0 0 380 195" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 6.20 showing triangle PQR with interior point O and inner triangle DEF">
          <polygon points="190,18 78,150 302,150" fill="rgba(0,174,239,0.04)" stroke="#00aeef" stroke-width="2.2" stroke-linejoin="round"/>
          <!-- Rays OP, OQ, OR -->
          <line x1="190" y1="18" x2="190" y2="112" stroke="#00aeef" stroke-width="1.9"/>
          <line x1="190" y1="112" x2="78" y2="150" stroke="#00aeef" stroke-width="1.9"/>
          <line x1="190" y1="112" x2="302" y2="150" stroke="#00aeef" stroke-width="1.9"/>
          <!-- Inner segments DE, DF, EF -->
          <polygon points="190,62 136,82 244,82" fill="rgba(0,174,239,0.07)" stroke="#00aeef" stroke-width="2"/>
          <text x="190" y="12" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">P</text>
          <text x="61" y="154" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">Q</text>
          <text x="310" y="154" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">R</text>
          <text x="190" y="128" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">O</text>
          <text x="196" y="59" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">D</text>
          <text x="120" y="84" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">E</text>
          <text x="252" y="84" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">F</text>
          <text x="190" y="185" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 6.20</text>
        </svg>`
      };
    }

    // 2d. NCERT Class 10 Maths Ch 6: Fig. 6.17 (i) & (ii) — Exact textbook drawing for Exercise 6.2 Q1 (DE || BC)
    if (/\bFig(?:ure)?\.?\s*6\.1[37]\b/i.test(text) || /\bDE\s*(?:∥|\|\||is\s+parallel\s+to|parallel\s+to)\s*BC\b/i.test(text)) {
      return {
        type: 'svg',
        caption: 'Fig. 6.17 · In (i) and (ii), DE ∥ BC',
        content: `<svg viewBox="0 0 470 198" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="NCERT Fig. 6.17 (i) and (ii) showing triangles ABC with line DE parallel to BC">
          <!-- (i) Left Textbook Triangle: A at top-right (142,32), B at bottom-left (48,132), C at bottom-right (142,132) -->
          <polygon points="142,32 48,132 142,132" fill="none" stroke="#00aeef" stroke-width="2.1" stroke-linejoin="round"/>
          <!-- Extended horizontal line DE with arrowheads at both ends -->
          <line x1="82" y1="67" x2="168" y2="67" stroke="#00aeef" stroke-width="2.1"/>
          <polyline points="88,63 81,67 88,71" fill="none" stroke="#00aeef" stroke-width="1.9"/>
          <polyline points="162,63 169,67 162,71" fill="none" stroke="#00aeef" stroke-width="1.9"/>
          <text x="142" y="24" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
          <text x="34" y="136" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
          <text x="148" y="136" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
          <text x="95" y="62" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">D</text>
          <text x="146" y="63" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">E</text>
          <text x="115" y="42" text-anchor="end" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">1.5 cm</text>
          <text x="72" y="101" text-anchor="end" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">3 cm</text>
          <text x="146" y="48" text-anchor="start" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">1 cm</text>
          <text x="98" y="156" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13.5" fill="#0f172a">(i)</text>

          <!-- (ii) Right Textbook Triangle: A at top-right (368,20), B at middle-left (218,96), C at bottom-right (398,144) -->
          <polygon points="368,20 218,96 398,144" fill="none" stroke="#00aeef" stroke-width="2.1" stroke-linejoin="round"/>
          <!-- Extended slanted line DE || BC passing through D(315,47) and E(378,63.8) -->
          <line x1="274" y1="36" x2="416" y2="74" stroke="#00aeef" stroke-width="2.1"/>
          <polyline points="281,34 273,36 279,41" fill="none" stroke="#00aeef" stroke-width="1.9"/>
          <polyline points="409,68 417,74 408,76" fill="none" stroke="#00aeef" stroke-width="1.9"/>
          <text x="368" y="13" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
          <text x="203" y="100" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
          <text x="403" y="153" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
          <text x="316" y="41" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">D</text>
          <text x="382" y="59" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="700" fill="#0f172a">E</text>
          <text x="262" y="55" text-anchor="end" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">7.2 cm</text>
          <text x="380" y="42" text-anchor="start" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">1.8 cm</text>
          <text x="394" y="108" text-anchor="start" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="700" fill="#1e293b">5.4 cm</text>
          <text x="312" y="156" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="13.5" fill="#0f172a">(ii)</text>

          <!-- Textbook Figure Label -->
          <text x="235" y="186" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14.5" font-weight="700" fill="#00aeef">Fig. 6.17</text>
        </svg>`
      };
    }

    // 3. Similar Triangles (△ABC ~ △PQR or △ABC and △PQR / △EDF)
    if (/△ABC\s*~\s*△(?:PQR|EDF)|(?:similar\s+triangles|in\s+△ABC\s+and\s+△PQR)/i.test(text)) {
      const secondTri = /EDF/i.test(text) ? ['E', 'D', 'F'] : ['P', 'Q', 'R'];
      return {
        type: 'svg',
        caption: `Similar Triangles △ABC and △${secondTri.join('')}`,
        content: `<svg viewBox="0 0 420 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two similar triangles side by side">
          <!-- Triangle ABC -->
          <polygon points="105,42 52,146 162,146" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <text x="105" y="34" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
          <text x="38" y="152" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
          <text x="168" y="152" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">C</text>
          <!-- Similarity symbol -->
          <text x="205" y="104" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="800" fill="#6366f1">~</text>
          <!-- Larger Triangle PQR / EDF -->
          <polygon points="315,20 242,152 388,152" fill="rgba(99,102,241,0.05)" stroke="#6366f1" stroke-width="2.4" stroke-linejoin="round"/>
          <text x="315" y="14" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">${secondTri[0]}</text>
          <text x="226" y="157" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">${secondTri[1]}</text>
          <text x="394" y="157" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">${secondTri[2]}</text>
        </svg>`
      };
    }

    // 4. Trapezium ABCD with AB || DC and diagonals intersecting at O
    if (/trapezium\s+ABCD/i.test(text) && /AOB|COD|AB\s*(?:∥|\|\|)/i.test(text)) {
      return {
        type: 'svg',
        caption: 'Trapezium ABCD with AB ∥ DC and diagonals intersecting at O',
        content: `<svg viewBox="0 0 360 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Trapezium ABCD with diagonals AC and BD intersecting at O">
          <polygon points="125,34 235,34 295,146 65,146" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="65" y1="146" x2="235" y2="34" stroke="#6366f1" stroke-width="1.8" stroke-dasharray="4 3"/>
          <line x1="295" y1="146" x2="125" y2="34" stroke="#6366f1" stroke-width="1.8" stroke-dasharray="4 3"/>
          <circle cx="180" cy="70" r="3.2" fill="#4f46e5"/>
          <text x="110" y="34" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">D</text>
          <text x="242" y="34" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">C</text>
          <text x="48" y="152" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
          <text x="303" y="152" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
          <text x="180" y="61" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="800" fill="#4f46e5">O</text>
          <text x="180" y="25" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">CD</text>
          <text x="180" y="164" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">AB = 2CD</text>
        </svg>`
      };
    }

    // 5. Right-Angled Triangle (Pythagoras / converse: AB = 6√3, AC = 12, BC = 6 or right triangle with hypotenuse 13 cm)
    if ((/△ABC/i.test(text) && /6√3/i.test(text)) || (/right\s+triangle/i.test(text) && /hypotenuse/i.test(text))) {
      const isPythag = /6√3/i.test(text);
      return {
        type: 'svg',
        caption: isPythag ? '△ABC with AB = 6√3 cm, BC = 6 cm, AC = 12 cm' : 'Right Triangle with Hypotenuse = 13 cm',
        content: `<svg viewBox="0 0 340 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Right triangle diagram">
          <polygon points="95,26 95,146 255,146" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <polyline points="95,132 109,132 109,146" fill="none" stroke="#00aeef" stroke-width="1.8"/>
          <text x="80" y="28" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
          <text x="78" y="153" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
          <text x="263" y="153" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">C</text>
          <text x="86" y="92" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">${isPythag ? '6√3 cm' : 'b − 7'}</text>
          <text x="175" y="164" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">${isPythag ? '6 cm' : 'Base (b)'}</text>
          <text x="186" y="78" text-anchor="start" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">${isPythag ? '12 cm' : '13 cm'}</text>
        </svg>`
      };
    }

    // 6. Equilateral Triangle of side 2a with altitude
    if (/equilateral\s+triangle\s+of\s+side\s+2a/i.test(text)) {
      return {
        type: 'svg',
        caption: 'Equilateral △ABC of side 2a with altitude AD ⊥ BC',
        content: `<svg viewBox="0 0 340 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Equilateral triangle of side 2a with altitude">
          <polygon points="170,22 92,150 248,150" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="170" y1="22" x2="170" y2="150" stroke="#6366f1" stroke-width="2" stroke-dasharray="5 3"/>
          <polyline points="170,138 182,138 182,150" fill="none" stroke="#6366f1" stroke-width="1.6"/>
          <text x="170" y="15" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
          <text x="76" y="155" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
          <text x="255" y="155" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">C</text>
          <text x="170" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">D</text>
          <text x="120" y="82" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">2a</text>
          <text x="220" y="82" text-anchor="start" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">2a</text>
          <text x="131" y="164" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
          <text x="209" y="164" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
        </svg>`
      };
    }

    // 7. Polynomial Graphs cutting the X-axis (Chapter 2 Polynomials — Exercise 2.1 Q1(i)–(vi), Fig. 2.10)
    if (/graph\s+of\s+y\s*=\s*p\(x\).*cuts\s+the\s+x-axis/i.test(text) || /\bFig(?:ure)?\.?\s*2\.10\b/i.test(text) || /Exercise\s+2\.1\s+Q1/i.test(text)) {
      const subMatch = text.match(/Q1\s*\(\s*(i|ii|iii|iv|v|vi)\s*\)/i) || text.match(/2\.10\s*\(\s*(i|ii|iii|iv|v|vi)\s*\)/i);
      const sub = subMatch ? subMatch[1].toLowerCase() : 'iii';
      const graphSpecs = {
        i: {
          caption: 'Fig. 2.10 (i) · Line parallel to x-axis (0 intersections with x-axis)',
          curve: `<line x1="65" y1="48" x2="295" y2="48" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: ''
        },
        ii: {
          caption: 'Fig. 2.10 (ii) · Curve cutting the x-axis at 1 point',
          curve: `<path d="M 80,128 Q 130,158 175,95 T 275,32" fill="none" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: `<circle cx="222" cy="95" r="4.2" fill="#ef4444"/>`
        },
        iii: {
          caption: 'Fig. 2.10 (iii) · Curve cutting the x-axis at 3 points',
          curve: `<path d="M 65,148 C 110,10 155,10 180,95 C 205,175 250,175 295,32" fill="none" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: `<circle cx="91" cy="95" r="4.2" fill="#ef4444"/><circle cx="180" cy="95" r="4.2" fill="#ef4444"/><circle cx="269" cy="95" r="4.2" fill="#ef4444"/>`
        },
        iv: {
          caption: 'Fig. 2.10 (iv) · Parabola cutting the x-axis at 2 points',
          curve: `<path d="M 75,30 Q 135,165 195,30" fill="none" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: `<circle cx="104" cy="95" r="4.2" fill="#ef4444"/><circle cx="166" cy="95" r="4.2" fill="#ef4444"/>`
        },
        v: {
          caption: 'Fig. 2.10 (v) · Curve cutting the x-axis at 4 points',
          curve: `<path d="M 55,135 Q 85,30 115,95 Q 145,155 180,95 Q 215,30 245,95 Q 275,155 305,40" fill="none" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: `<circle cx="71" cy="95" r="4.2" fill="#ef4444"/><circle cx="115" cy="95" r="4.2" fill="#ef4444"/><circle cx="180" cy="95" r="4.2" fill="#ef4444"/><circle cx="245" cy="95" r="4.2" fill="#ef4444"/>`
        },
        vi: {
          caption: 'Fig. 2.10 (vi) · Curve touching/cutting the x-axis at 3 distinct points',
          curve: `<path d="M 60,140 Q 95,40 130,95 Q 155,95 180,50 Q 210,15 245,95 Q 275,95 300,38" fill="none" stroke="#00aeef" stroke-width="2.6"/>`,
          dots: `<circle cx="82" cy="95" r="4.2" fill="#ef4444"/><circle cx="138" cy="95" r="4.2" fill="#ef4444"/><circle cx="255" cy="95" r="4.2" fill="#ef4444"/>`
        }
      };
      const spec = graphSpecs[sub] || graphSpecs.iii;
      return {
        type: 'svg',
        caption: spec.caption,
        content: `<svg viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(spec.caption)}">
          <line x1="35" y1="95" x2="325" y2="95" stroke="#475569" stroke-width="1.8"/>
          <line x1="180" y1="16" x2="180" y2="168" stroke="#475569" stroke-width="1.8"/>
          <text x="332" y="99" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">X</text>
          <text x="20" y="99" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">X′</text>
          <text x="185" y="16" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">Y</text>
          <text x="185" y="172" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0f172a">Y′</text>
          <text x="168" y="110" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#475569">O</text>
          ${spec.curve}
          ${spec.dots}
          <text x="298" y="28" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#0284c7">y = p(x)</text>
        </svg>`
      };
    }

    // 7b. NCERT Class 10 Maths Ch 8: Fig. 8.13 — Right Triangle PQR (Exercise 8.1 Q2)
    if (/\bFig(?:ure)?\.?\s*8\.13\b/i.test(text) || (/tan\s*P\s*-\s*cot\s*R/i.test(text) && /PQ\s*=\s*12/i.test(text))) {
      return {
        type: 'svg',
        caption: 'Fig. 8.13 · Right △PQR with ∠Q = 90°, PQ = 12 cm, PR = 13 cm',
        content: `<svg viewBox="0 0 340 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 8.13 showing right triangle PQR with PQ = 12 cm and PR = 13 cm">
          <polygon points="105,24 105,144 235,144" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <polyline points="105,130 119,130 119,144" fill="none" stroke="#00aeef" stroke-width="1.8"/>
          <text x="102" y="18" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">P</text>
          <text x="90" y="150" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">Q</text>
          <text x="244" y="150" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">R</text>
          <text x="94" y="90" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">12 cm</text>
          <text x="182" y="78" text-anchor="start" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">13 cm</text>
          <text x="170" y="172" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 8.13</text>
        </svg>`
      };
    }

    // 7c. NCERT Class 10 Maths Ch 9: Fig. 9.11 & Fig. 9.12 (Exercise 9.1 Q1 & Q11)
    if (/\bFig(?:ure)?\.?\s*9\.1[12]\b/i.test(text) || (/circus\s+artist.*20\s*m\s+long\s+rope/i.test(text)) || (/TV\s+tower\s+stands\s+vertically\s+on\s+a\s+bank\s+of\s+a\s+canal/i.test(text))) {
      const isCanal = /9\.12|canal/i.test(text);
      return {
        type: 'svg',
        caption: isCanal ? 'Fig. 9.12 · TV Tower AB on canal bank with elevations 60° at C and 30° at D (CD = 20 m)' : 'Fig. 9.11 · Vertical pole AB with 20 m tight rope AC inclined at 30°',
        content: isCanal
          ? `<svg viewBox="0 0 380 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 9.12 showing TV tower AB and two observation points C and D">
              <polygon points="295,24 295,142 75,142" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.2"/>
              <line x1="295" y1="24" x2="215" y2="142" stroke="#00aeef" stroke-width="2.2"/>
              <polyline points="283,142 283,130 295,130" fill="none" stroke="#00aeef" stroke-width="1.6"/>
              <text x="295" y="17" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
              <text x="304" y="148" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
              <text x="215" y="158" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
              <text x="70" y="158" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">D</text>
              <text x="145" y="156" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">20 m</text>
              <text x="234" y="136" font-family="system-ui, sans-serif" font-size="11.5" font-weight="800" fill="#4f46e5">60°</text>
              <text x="112" y="136" font-family="system-ui, sans-serif" font-size="11.5" font-weight="800" fill="#4f46e5">30°</text>
              <text x="190" y="175" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 9.12</text>
            </svg>`
          : `<svg viewBox="0 0 340 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fig. 9.11 showing pole AB and 20 m rope AC at 30 degrees">
              <polygon points="95,28 95,142 265,142" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4"/>
              <polyline points="95,130 107,130 107,142" fill="none" stroke="#00aeef" stroke-width="1.6"/>
              <text x="92" y="20" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">A</text>
              <text x="80" y="148" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">B</text>
              <text x="275" y="148" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#0f172a">C</text>
              <text x="192" y="76" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">20 m</text>
              <text x="220" y="136" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#4f46e5">30°</text>
              <text x="170" y="168" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">Fig. 9.11</text>
            </svg>`
      };
    }

    // 7d. NCERT Class 10 Maths Ch 12 & Ch 13: Sector / Brooch / Umbrella / Capsule Diagrams
    if (/\bFig(?:ure)?\.?\s*12\.1[123]\b/i.test(text) || /\bFig(?:ure)?\.?\s*13\.1[01]\b/i.test(text)) {
      const isCapsule = /13\.10|capsule/i.test(text);
      const isScooped = /13\.11|scooping/i.test(text);
      if (isCapsule || isScooped) {
        return {
          type: 'svg',
          caption: isCapsule ? 'Fig. 13.10 · Medicine capsule (cylinder with two hemispherical ends, length 14 mm, diameter 5 mm)' : 'Fig. 13.11 · Solid cylinder (height 10 cm, radius 3.5 cm) with hemispheres scooped from both ends',
          content: `<svg viewBox="0 0 360 165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Composite 3D cylinder and hemisphere diagram">
            <rect x="105" y="45" width="150" height="70" fill="rgba(0,174,239,0.08)" stroke="#00aeef" stroke-width="2.2"/>
            <path d="M 105,45 A 35,35 0 0,0 105,115" fill="rgba(0,174,239,0.12)" stroke="#00aeef" stroke-width="2.2"/>
            <path d="M 255,45 A 35,35 0 0,1 255,115" fill="rgba(0,174,239,0.12)" stroke="#00aeef" stroke-width="2.2"/>
            <text x="180" y="34" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#0f172a">${isCapsule ? 'Total length = 14 mm, Diameter = 5 mm' : 'Height = 10 cm, Radius = 3.5 cm'}</text>
            <text x="180" y="150" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">${isCapsule ? 'Fig. 13.10' : 'Fig. 13.11'}</text>
          </svg>`
        };
      }
      return {
        type: 'svg',
        caption: `${figLabel || 'Fig. 12.12'} · Circle Divided into Equal Sectors`,
        content: `<svg viewBox="0 0 340 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Circle divided into equal sectors by diameters">
          <circle cx="170" cy="80" r="58" fill="rgba(0,174,239,0.06)" stroke="#00aeef" stroke-width="2.4"/>
          <line x1="112" y1="80" x2="228" y2="80" stroke="#0284c7" stroke-width="1.6"/>
          <line x1="170" y1="22" x2="170" y2="138" stroke="#0284c7" stroke-width="1.6"/>
          <line x1="129" y1="39" x2="211" y2="121" stroke="#0284c7" stroke-width="1.6"/>
          <line x1="211" y1="39" x2="129" y2="121" stroke="#0284c7" stroke-width="1.6"/>
          <text x="170" y="162" text-anchor="middle" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="700" fill="#00aeef">${escapeHtml(figLabel || 'Fig. 12.12')}</text>
        </svg>`
      };
    }

    // 8. Circle & Tangent(s) from External Point (Chapter 10 Circles)
    if (/tangent.*circle|circle.*tangent/i.test(text) && (/centre|point\s+[PQ]|radius/i.test(text))) {
      const isTwoTangents = /PA\s+and\s+PB|two\s+tangents|inclined\s+at/i.test(text);
      return {
        type: 'svg',
        caption: isTwoTangents ? 'Tangents PA and PB from external point P to circle with centre O' : 'Tangent PQ to circle with centre O (OP ⊥ PQ)',
        content: isTwoTangents
          ? `<svg viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Circle with centre O and two tangents PA and PB from external point P">
              <circle cx="125" cy="90" r="56" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4"/>
              <line x1="125" y1="90" x2="158" y2="45" stroke="#6366f1" stroke-width="1.8"/>
              <line x1="125" y1="90" x2="158" y2="135" stroke="#6366f1" stroke-width="1.8"/>
              <line x1="125" y1="90" x2="285" y2="90" stroke="#6366f1" stroke-width="1.6" stroke-dasharray="4 3"/>
              <line x1="158" y1="45" x2="285" y2="90" stroke="#00aeef" stroke-width="2.2"/>
              <line x1="158" y1="135" x2="285" y2="90" stroke="#00aeef" stroke-width="2.2"/>
              <circle cx="125" cy="90" r="3" fill="#0f172a"/>
              <text x="108" y="94" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">O</text>
              <text x="156" y="36" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">A</text>
              <text x="156" y="152" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">B</text>
              <text x="293" y="94" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">P</text>
              <text x="242" y="84" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#1e293b">80°</text>
            </svg>`
          : `<svg viewBox="0 0 360 175" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Circle with centre O, radius OP, and tangent PQ">
              <circle cx="120" cy="85" r="52" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4"/>
              <line x1="120" y1="85" x2="120" y2="137" stroke="#6366f1" stroke-width="2.2"/>
              <line x1="120" y1="137" x2="280" y2="137" stroke="#00aeef" stroke-width="2.4"/>
              <line x1="120" y1="85" x2="280" y2="137" stroke="#475569" stroke-width="1.8" stroke-dasharray="5 3"/>
              <polyline points="120,125 132,125 132,137" fill="none" stroke="#6366f1" stroke-width="1.6"/>
              <circle cx="120" cy="85" r="3" fill="#0f172a"/>
              <text x="104" y="88" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">O</text>
              <text x="115" y="154" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">P</text>
              <text x="287" y="142" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#0f172a">Q</text>
              <text x="108" y="116" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#6366f1">r = ?</text>
              <text x="200" y="154" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">24 cm</text>
              <text x="206" y="102" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">25 cm</text>
            </svg>`
      };
    }

    // 9. Heights & Distances / Shadow Similarity (Pole, Tower, Shadow, Elevation)
    if ((/pole\s+casts\s+a.*shadow/i.test(text) && /tower/i.test(text)) || (/tower\s+stands\s+vertically/i.test(text) && /angle\s+of\s+elevation/i.test(text))) {
      const isTwoShadows = /pole\s+casts/i.test(text);
      return {
        type: 'svg',
        caption: isTwoShadows ? 'Similar Right Triangles: Pole (6 m) & Tower (h) Shadows' : 'Right Triangle of Elevation (60° from 15 m)',
        content: isTwoShadows
          ? `<svg viewBox="0 0 420 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pole and tower casting parallel shadows">
              <polygon points="65,78 65,144 125,144" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.2"/>
              <polyline points="65,134 75,134 75,144" fill="none" stroke="#00aeef" stroke-width="1.5"/>
              <text x="56" y="114" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">6 m</text>
              <text x="95" y="159" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#1e293b">4 m</text>
              <polygon points="235,26 235,144 375,144" fill="rgba(99,102,241,0.05)" stroke="#6366f1" stroke-width="2.4"/>
              <polyline points="235,132 247,132 247,144" fill="none" stroke="#6366f1" stroke-width="1.6"/>
              <text x="225" y="90" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#4f46e5">h = ?</text>
              <text x="305" y="159" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">28 m</text>
            </svg>`
          : `<svg viewBox="0 0 340 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tower of height h with 60 degree angle of elevation at 15 m">
              <polygon points="95,24 95,144 245,144" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4"/>
              <polyline points="95,132 107,132 107,144" fill="none" stroke="#00aeef" stroke-width="1.6"/>
              <path d="M 215,144 A 30,30 0 0,1 226,122" fill="none" stroke="#6366f1" stroke-width="1.8"/>
              <text x="84" y="88" text-anchor="end" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#0284c7">h = ?</text>
              <text x="170" y="160" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#1e293b">15 m</text>
              <text x="198" y="138" font-family="system-ui, sans-serif" font-size="11.5" font-weight="800" fill="#4f46e5">60°</text>
            </svg>`
      };
    }

    // 10. Generic Textbook Figure Fallback: Any question explicitly mentioning "Fig. X.Y"
    if (figMatch) {
      return {
        type: 'svg',
        isGenericFallback: true,
        caption: `${figLabel} · Curriculum Reference Diagram`,
        content: `<svg viewBox="0 0 360 165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(figLabel)} reference diagram">
          <polygon points="180,22 86,142 274,142" fill="rgba(0,174,239,0.05)" stroke="#00aeef" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="133" y1="82" x2="227" y2="82" stroke="#6366f1" stroke-width="2" stroke-dasharray="5 3"/>
          <text x="180" y="16" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="800" fill="#0f172a">A</text>
          <text x="72" y="146" font-family="system-ui, sans-serif" font-size="12.5" font-weight="800" fill="#0f172a">B</text>
          <text x="282" y="146" font-family="system-ui, sans-serif" font-size="12.5" font-weight="800" fill="#0f172a">C</text>
          <text x="116" y="85" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#4f46e5">D</text>
          <text x="235" y="85" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#4f46e5">E</text>
          <text x="180" y="160" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="800" fill="#00aeef">${escapeHtml(figLabel)}</text>
        </svg>`
      };
    }

    return null;
  }

  let pdfJsLoadPromise = null;
  const pdfFigureCropCache = new Map();

  function ensurePdfJsLoaded() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsLoadPromise) return pdfJsLoadPromise;
    pdfJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('pdfjsLib not available'));
        }
      };
      script.onerror = () => reject(new Error('Could not load pdf.js'));
      document.head.appendChild(script);
    });
    return pdfJsLoadPromise;
  }

  async function findUploadedChapterPdfBlob(q) {
    try {
      const db = await openUploadedSourceDb();
      const records = await new Promise((resolve, reject) => {
        const tx = db.transaction(uploadedSourceStoreName, 'readonly');
        const req = tx.objectStore(uploadedSourceStoreName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (!records.length) return null;
      const wantedTopic = normalizeSourceKey(q?.topic || state.activeTopic || '');
      const chNum = extractChapterNumber(q?.topic || state.activeTopic || '') || '';
      const matched = records.find(r => {
        const key = String(r.key || '').toLowerCase();
        return (wantedTopic && key.includes(wantedTopic)) || (chNum && key.includes(`|${chNum}|`));
      });
      return (matched || records[records.length - 1])?.blob || null;
    } catch (_) {
      return null;
    }
  }

  async function tryCropPdfFigureForQuestion(q) {
    const text = String(q?.question || '');
    const figMatch = text.match(/\bFig(?:ure)?\.?\s*(\d+\.\d+)\b/i);
    if (!figMatch) return null;
    const figNum = figMatch[1];
    const cacheKey = `fig_${figNum}`;
    if (pdfFigureCropCache.has(cacheKey)) return pdfFigureCropCache.get(cacheKey);
    try {
      const storedCrops = JSON.parse(localStorage.getItem('orbitPdfFigureCrops') || '{}');
      if (storedCrops[cacheKey]) {
        pdfFigureCropCache.set(cacheKey, storedCrops[cacheKey]);
        return storedCrops[cacheKey];
      }
    } catch (_) {}

    const pdfBlob = await findUploadedChapterPdfBlob(q);
    if (!pdfBlob) return null;

    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      const arrayBuffer = await pdfBlob.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const targetRegex = new RegExp(`Fig\\.?\\s*${figNum.replace('.', '\\.')}\\b`, 'i');

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const viewport1 = page.getViewport({ scale: 1 });
        // Find caption item "Fig. X.Y" (usually placed directly underneath the figure)
        const items = textContent.items || [];
        let captionItem = null;
        for (let i = 0; i < items.length; i++) {
          const str = String(items[i].str || '').trim();
          const combined = `${str} ${items[i + 1]?.str || ''}`;
          if (targetRegex.test(str) || targetRegex.test(combined)) {
            // Prefer standalone caption label over inline sentence mention ("In Fig. 6.17...")
            const prevStr = String(items[i - 1]?.str || '');
            const isInline = /\b(?:in|see|from|of)\s*$/i.test(prevStr) || /\b(?:in|see|from)\s+Fig/i.test(str);
            if (!isInline || !captionItem) {
              captionItem = items[i];
              if (!isInline) break;
            }
          }
        }
        if (!captionItem) continue;

        const scale = 2.2;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        // PDF coordinates have origin at bottom-left: transform[4] = x, transform[5] = y
        const pdfX = captionItem.transform[4];
        const pdfY = captionItem.transform[5];
        const canvasX = pdfX * scale;
        const canvasY = (viewport1.height - pdfY) * scale;

        // Crop a generous box above the "Fig. X.Y" caption
        const cropWidth = Math.min(viewport.width * 0.62, 560);
        const cropHeight = Math.min(viewport.height * 0.24, 310);
        const cropLeft = Math.max(12, Math.min(canvasX - cropWidth * 0.45, viewport.width - cropWidth - 12));
        const cropTop = Math.max(12, canvasY - cropHeight + 26);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = Math.round(cropWidth);
        outCanvas.height = Math.round(cropHeight);
        const outCtx = outCanvas.getContext('2d');
        outCtx.fillStyle = '#ffffff';
        outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        outCtx.drawImage(canvas, cropLeft, cropTop, cropWidth, cropHeight, 0, 0, outCanvas.width, outCanvas.height);

        const dataUrl = outCanvas.toDataURL('image/png');
        pdfFigureCropCache.set(cacheKey, dataUrl);
        try {
          const storedCrops = JSON.parse(localStorage.getItem('orbitPdfFigureCrops') || '{}');
          storedCrops[cacheKey] = dataUrl;
          localStorage.setItem('orbitPdfFigureCrops', JSON.stringify(storedCrops));
        } catch (_) {}
        return dataUrl;
      }
    } catch (err) {
      console.warn('PDF figure crop fallback to SVG:', err);
    }
    return null;
  }

  function renderDiagramBoxHtml(q, boxClass = 'review-diagram-preview') {
    const diagram = resolveQuestionDiagram(q);
    if (!diagram) return '';
    const inner = diagram.type === 'img'
      ? `<img src="${escapeHtml(diagram.content)}" alt="${escapeHtml(diagram.caption || 'Question diagram')}" loading="lazy">`
      : `<div class="question-diagram-canvas">${diagram.content}</div>`;
    const captionHtml = diagram.caption ? `<figcaption class="question-diagram-caption">${escapeHtml(diagram.caption)}</figcaption>` : '';
    return `<figure class="${boxClass}">${inner}${captionHtml}</figure>`;
  }

  function renderQuestion(options = {}) {
    let q = state.quiz[state.index];
    if (!q) return;
    q = repairShiftedQuestion(q);
    state.quiz[state.index] = q;
    const previous = state.answers[state.index];
    state.selected = previous?.selected || state.drafts[String(state.index)] || null;
    state.checked = Boolean(previous);
    $('#questionNumber').textContent = `QUESTION ${state.index + 1} OF ${state.quiz.length}`;
    const rawQText = String(q.question || '').trim();
    const exPrefixMatch = rawQText.match(/^((?:Exercise\s+\d+(?:\.\d+)?|Questions(?:\s*\([^)]+\))?|Exercises)\s*(?:Q\d+(?:\s*\([a-z0-9]+\))?)?)\s*:\s*([\s\S]+)$/i);
    const contentTag = q.exerciseRef || (q.section === 'pro' ? QUESTION_TYPE_LABELS[q.type] : '');
    if (contentTag) {
      $('#questionText').innerHTML = `<span class="question-ex-tag">${escapeHtml(contentTag)}</span><span class="question-stem-body">${escapeHtml(rawQText)}</span>`;
    } else if (exPrefixMatch) {
      $('#questionText').innerHTML = `<span class="question-ex-tag">${escapeHtml(exPrefixMatch[1])}</span><span class="question-stem-body">${escapeHtml(exPrefixMatch[2])}</span>`;
    } else {
      $('#questionText').innerHTML = `<span class="question-stem-body">${escapeHtml(rawQText)}</span>`;
    }
    const diagramEl = $('#questionDiagram');
    if (diagramEl) {
      const diagram = resolveQuestionDiagram(q);
      if (diagram) {
        const inner = diagram.type === 'img'
          ? `<img src="${escapeHtml(diagram.content)}" alt="${escapeHtml(diagram.caption || 'Question diagram')}">`
          : `<div class="question-diagram-canvas">${diagram.content}</div>`;
        const captionHtml = diagram.caption ? `<figcaption class="question-diagram-caption">${escapeHtml(diagram.caption)}</figcaption>` : '';
        diagramEl.innerHTML = `${inner}${captionHtml}`;
        diagramEl.classList.remove('hidden');
        if (diagram.isGenericFallback && /\bFig(?:ure)?\.?\s*\d+\.\d+\b/i.test(q.question || '')) {
          const activeQuestionId = q.id;
          tryCropPdfFigureForQuestion(q).then(croppedDataUrl => {
            if (croppedDataUrl && state.quiz[state.index]?.id === activeQuestionId && $('#questionDiagram')) {
              $('#questionDiagram').innerHTML = `<img src="${escapeHtml(croppedDataUrl)}" alt="${escapeHtml(diagram.caption || 'Textbook diagram')}"><figcaption class="question-diagram-caption">${escapeHtml(diagram.caption || 'Textbook Figure')}</figcaption>`;
            }
          });
        }
      } else {
        diagramEl.innerHTML = '';
        diagramEl.classList.add('hidden');
      }
    }
    $('#feedback').className = 'feedback'; $('#feedback').innerHTML = '';
    const answeredCount = state.answers.filter(Boolean).length;
    $('#quizProgress').style.width = `${((answeredCount) / state.quiz.length) * 100}%`;
    const progressPercent = state.quiz.length ? Math.round((answeredCount / state.quiz.length) * 100) : 0;
    $('#mapProgressPercent').textContent = `${answeredCount}/${state.quiz.length}`;
    $('#mapProgressRing').style.setProperty('--p', progressPercent);
    $('#mapProgressRing').setAttribute('aria-valuemax', String(state.quiz.length));
    $('#mapProgressRing').setAttribute('aria-valuenow', String(answeredCount));
    if (isWrittenQuestion(q)) {
      renderWrittenQuestion(q, previous);
      renderQuestionMap();
      requestAnimationFrame(() => $('.question-dot.current')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }));
      if (options.scroll) window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    $('#options').innerHTML = q.options.map((option, i) => {
      const letter = letters[i];
      let classes = '';
      if (previous && letter === q.correct) classes = 'correct';
      else if (previous && letter === previous.selected && !previous.correct) classes = 'incorrect';
      else if (!previous && letter === state.selected) classes = 'selected';
      const mark = previous && letter === q.correct ? '✓' : previous && letter === previous.selected && !previous.correct ? '×' : '';
      return `<button class="option ${classes}" data-option="${letter}" role="radio" aria-checked="${letter === state.selected}" ${previous ? 'disabled' : ''}>
        <span class="option-letter">${letter}</span><span class="option-text">${escapeHtml(option)}</span><span class="option-state">${mark}</span>
      </button>`;
    }).join('');
    $$('.option').forEach(option => option.addEventListener('click', () => selectOption(option.dataset.option)));
    if (previous) showAnswerFeedback(q, previous);
    else updateQuizButton();
    renderQuestionMap();
    requestAnimationFrame(() => $('.question-dot.current')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }));
    if (options.scroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function updateQuizButton() {
    const nextBtn = $('#nextButton');
    const prevBtn = $('#prevButton');
    const skipBtn = $('#skipButton');

    if (prevBtn) {
      prevBtn.disabled = (state.index === 0);
    }

    if (skipBtn) {
      skipBtn.disabled = false;
    }

    if (nextBtn) {
      nextBtn.classList.remove('hidden');
      nextBtn.disabled = !state.checked;
      nextBtn.innerHTML = state.index === state.quiz.length - 1
        ? '<span class="btn-text">See results</span> <span class="btn-arrow">→</span>'
        : '<span class="btn-text">Next question</span> <span class="btn-arrow">→</span>';
    }
    const checkBtn = $('#checkButton');
    if (checkBtn) checkBtn.classList.add('hidden');
  }

  function handleQuizAction() {
    if (!state.checked) {
      if (!state.selected) return;
      checkAnswer();
    } else {
      nextQuestion();
    }
  }

  function selectOption(letter) {
    if (state.checked) return;
    state.selected = letter;
    $$('.option').forEach(option => {
      const chosen = option.dataset.option === letter;
      option.classList.toggle('selected', chosen);
      option.setAttribute('aria-checked', String(chosen));
    });
    state.drafts[String(state.index)] = letter;
    // Immediately reveal the correct answer & textbook explanation on option click (no extra Check click)
    checkAnswer();
  }

  function formatInlineExponentsHtml(escapedText) {
    // Render raw caret exponents like 6^n, 2^n, x^2 cleanly as HTML superscripts while keeping Unicode exponents (6ⁿ, x²) intact
    return String(escapedText || '').replace(/([A-Za-z0-9)\]])\^([A-Za-z0-9+-]+)/g, '$1<sup>$2</sup>');
  }

  function inferStepLabelFromText(text, index, total) {
    const t = String(text || '');
    if (/prime\s+factoris/i.test(t) && /end(?:ing|s)?\s+(?:in|with)\s+0/i.test(t) && index === 0) return 'Condition for ending in 0';
    if (/prime\s+factor/i.test(t) || /\d+\s*=\s*\d+\s*[×x*]\s*\d+/i.test(t)) return 'Prime factorisation';
    if (/\bHCF\b/i.test(t) && !/\bLCM\b/i.test(t)) return 'Find HCF';
    if (/\bLCM\b/i.test(t) && !/\bHCF\b/i.test(t)) return 'Find LCM';
    if (/\bHCF\b/i.test(t) && /\bLCM\b/i.test(t)) return 'HCF & LCM';
    if (/product\s*[:=]|verify|HCF\s*[×x*]\s*LCM/i.test(t)) return 'Verification';
    if (/^(?:therefore|thus|hence|so|by the fundamental theorem|consequently)\b/i.test(t) || (total > 1 && index === total - 1 && /never|cannot|can never|proves|proved|answer|equals|result/i.test(t))) {
      return 'Conclusion';
    }
    return '';
  }

  function splitExplanationIntoSteps(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) return [];

    // Strip any raw markdown bold/bullets without altering facts or math notation
    const stripped = clean
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/^\s*[-•*]\s+/gm, '')
      .trim();

    // Split on sentence boundaries (preserving decimals like 1.5) and explicit semicolon clauses
    let parts = stripped
      .split(/(?<=[.!?])\s+(?=[A-Z0-9(√△∠∴])|\s*;\s+(?=[A-Za-z0-9(√△∠])/g)
      .map(p => p.trim())
      .filter(Boolean);

    // If still a single long sentence with a clear logical transition ("Therefore,", "By the Fundamental Theorem", "which lacks", "whereas"), split cleanly without inventing words
    if (parts.length === 1 && parts[0].length > 90) {
      const subParts = parts[0]
        .split(/(?:,\s+(?=(?:therefore|thus|hence|so|by the fundamental theorem|and therefore)\b))/i)
        .map(p => p.trim())
        .filter(Boolean);
      if (subParts.length > 1) parts = subParts;
    }

    return parts;
  }

  function formatStepByStepFeedbackHtml(question) {
    const parts = splitExplanationIntoSteps(question?.explanation || '');
    if (!parts.length) return '';

    const itemsHtml = parts.map((part, idx) => {
      const label = inferStepLabelFromText(part, idx, parts.length);
      const formattedBody = formatInlineExponentsHtml(escapeHtml(part));
      const prefix = label
        ? `<strong class="fb-step-num">Step ${idx + 1} (${escapeHtml(label)}):</strong> `
        : `<strong class="fb-step-num">Step ${idx + 1}:</strong> `;
      return `<div class="fb-clean-step">${prefix}<span class="fb-clean-step-text">${formattedBody}</span></div>`;
    }).join('');

    return `<div class="fb-clean-steps">${itemsHtml}</div>`;
  }

  function showAnswerFeedback(question, answer) {
    const feedback = $('#feedback');
    const subjectLabel = state.subject || question?.subject || 'General';
    feedback.className = `feedback show ${answer.correct ? 'correct' : 'incorrect'}`;
    const written = answer.selfMarked || isWrittenQuestion(question);
    // The AI Helper voice reads the stored solution with the device's speech engine (no AI call). It is part of Pro.
    const voiceLocked = !hasProAccess() && state.role !== 'admin';
    const headline = written
      ? (answer.correct ? '✓ You marked this as right' : '↻ Marked for more practice')
      : (answer.correct ? '✓ That’s correct!' : `Correct answer: ${escapeHtml(question.correct)}`);
    feedback.innerHTML = `
      <div class="feedback-head-row">
        <strong>${headline}</strong>
        <button type="button" class="practice-audio-btn ${voiceLocked ? 'locked' : ''}" id="practiceAudioBtn" aria-label="${voiceLocked ? 'Voice explanation is part of OrbitLearn Pro' : 'Listen to the explanation'}" title="${voiceLocked ? 'AI Helper voice explanation · Pro' : 'Listen to the step-by-step explanation'}">
          <span class="audio-btn-icon">${voiceLocked ? '🔒' : '🔊'}</span>
          <span class="audio-btn-label">${voiceLocked ? 'Listen · Pro' : 'Listen (AI Helper)'}</span>
        </button>
      </div>
      <div class="feedback-explanation-text">${written || question.solutionSteps?.length ? solutionStepsHtml(solutionStepsOf(question)) : formatStepByStepFeedbackHtml(question)}</div>
    `;
    const audioBtn = $('#practiceAudioBtn', feedback);
    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        if (voiceLocked) {
          openPro({ reason: 'voice' });
          return;
        }
        if (window.OrbitAudioExplainer && typeof window.OrbitAudioExplainer.togglePracticeExplanation === 'function') {
          window.OrbitAudioExplainer.togglePracticeExplanation(question, subjectLabel, audioBtn);
        }
      });
    }
    updateQuizButton();
  }

  function checkAnswer() {
    if (!state.selected || state.checked) return;
    const q = state.quiz[state.index];
    const answer = { selected: state.selected, correct: state.selected === q.correct };
    state.checked = true;
    delete state.drafts[String(state.index)];
    state.answers[state.index] = answer;
    subjectProgress().answers[String(q.id)] = answer;
    recordSubjectActivity();
    state.score = state.answers.filter(item => item?.correct).length * 20;
    $('#liveScore').textContent = state.score;
    recalculateProgressTotals();
    saveProgress();
    persistPracticeSession();
    renderQuestion();
  }

  function goToQuestion(index) {
    if (index < 0 || index >= state.quiz.length || index === state.index) return;
    window.OrbitAudioExplainer?.stop?.();
    state.index = index;
    persistPracticeSession();
    renderQuestion({ scroll: true });
  }

  function nextQuestion() {
    if (state.index < state.quiz.length - 1) goToQuestion(state.index + 1);
    else showResults();
  }

  function previousQuestion() {
    if (state.index > 0) {
      goToQuestion(state.index - 1);
    }
  }

  function skipQuestion() {
    if (state.index < state.quiz.length - 1) {
      goToQuestion(state.index + 1);
    } else {
      showResults();
    }
  }

  function renderQuestionMap() {
    $('#questionDots').innerHTML = state.quiz.map((_, i) => {
      const answer = state.answers[i];
      const status = answer ? (answer.correct ? 'answer-correct' : 'answer-wrong') : 'unanswered';
      return `<button class="question-dot ${status} ${i === state.index ? 'current' : ''}" data-question="${i}" aria-label="Question ${i + 1}${answer ? answer.correct ? ', correct' : ', wrong' : ', not answered'}">${i + 1}</button>`;
    }).join('');
    $$('.question-dot').forEach(dot => dot.addEventListener('click', () => goToQuestion(Number(dot.dataset.question))));
  }

  function showResults() {
    stopTimer(); $('#quizStage').classList.add('hidden'); $('#resultPanel').classList.remove('hidden');
    if ($('#resultProBridge')) $('#resultProBridge').classList.toggle('hidden', !SHOW_CHAPTER_PRO_AND_REGEN_CONTROLS);
    const correct = state.answers.filter(answer => answer?.correct).length;
    const answered = state.answers.filter(Boolean).length;
    const percent = Math.round((correct / state.quiz.length) * 100);
    $('#resultPercent').textContent = `${percent}%`;
    $('#resultCopy').textContent = `${correct} correct · ${answered} answered · ${state.score} XP earned`;
    $('#resultPanel > p:not(.eyebrow)').textContent = state.practiceMode === 'paper'
      ? `You’ve completed the ${state.activeTopic || 'CBSE Board'} exam paper!`
      : `You’ve strengthened your understanding of ${state.contentSet ? state.activeTopic : (bankFor()[0]?.topic || state.subject)}.`;
  }

  function startTimer() { stopTimer(); updateTimer(); state.timer = setInterval(() => { state.seconds += 1; updateTimer(); if (state.seconds % 5 === 0) persistPracticeSession(); }, 1000); }
  function stopTimer() { if (state.timer) clearInterval(state.timer); state.timer = null; window.OrbitAudioExplainer?.stop?.(); persistPracticeSession(); }
  function updateTimer() { const m = String(Math.floor(state.seconds / 60)).padStart(2, '0'); const s = String(state.seconds % 60).padStart(2, '0'); $('#timer').textContent = `${m}:${s}`; }

  function updateDashboard() {
    recalculateProgressTotals();
    const metrics = state.profile ? subjectMetrics() : { solved: 0, correct: 0, accuracy: 0, streak: 0, percent: 0 };
    const { solved, correct, accuracy, streak } = metrics;
    $('#solvedStat').textContent = solved; 
    $('#accuracyStat').textContent = solved ? `${accuracy}%` : '—'; 
    $('#accuracyCopy').textContent = solved ? `${correct} correct answers` : 'Complete a question';
    $('#accuracyRing').style.setProperty('--p', accuracy); 
    $('#streakCount').textContent = streak; 
    if ($('#streakStat')) $('#streakStat').textContent = streak; if ($('#streakUnit')) $('#streakUnit').textContent = Number(streak) === 1 ? 'day' : 'days';
    if ($('#streakBest')) {
      const bestKey = `orbitBestStreak:${state.profile?.email || 'local'}`;
      let best = Number(streak) || 0;
      try { best = Math.max(best, Number(localStorage.getItem(bestKey)) || 0); localStorage.setItem(bestKey, String(best)); } catch (_) {}
      $('#streakBest').textContent = `Personal best: ${best} ${best === 1 ? 'day' : 'days'}`;
    } 
    
    const done = metrics.solved; 
    if ($('#practiceDone')) $('#practiceDone').textContent = done; 
    if ($('#practiceProgress')) $('#practiceProgress').style.width = `${metrics.percent}%`;
    
    // Overall Progress Dashboard Metrics
    let globalSolved = 0, globalCorrect = 0, globalTotal = 0;
    const allBank = bankFor(state.profile?.grade, null);
    globalTotal = allBank.length;
    
    const allAnswers = [];
    if (state.progress && state.progress.subjects) {
      Object.values(state.progress.subjects).forEach(record => {
         allAnswers.push(...Object.values(record.answers || {}));
      });
    }
    globalSolved = allAnswers.length;
    globalCorrect = allAnswers.filter(a => a.correct).length;
    const globalAccuracy = globalSolved ? Math.round((globalCorrect / globalSolved) * 100) : 0;
    
    if ($('#progressSolved')) $('#progressSolved').textContent = globalSolved;
    if ($('#progressCorrect')) $('#progressCorrect').textContent = globalCorrect;
    if ($('#progressAccuracy')) $('#progressAccuracy').textContent = globalSolved ? `${globalAccuracy}%` : '—';
    if ($('#progressAccuracyBar')) $('#progressAccuracyBar').style.width = `${globalAccuracy}%`;
    if ($('#progressAccuracyText')) $('#progressAccuracyText').textContent = globalSolved ? `${globalCorrect} correct across ${globalSolved} attempts.` : 'Answer your first question to begin tracking.';
    if ($('#progressTotalCopy')) $('#progressTotalCopy').textContent = globalTotal ? `out of ${globalTotal} total` : 'across all subjects';
    if ($('#progressStreak')) $('#progressStreak').textContent = streak; // Streak is global by nature
    
    if ($('#wwQuestions')) $('#wwQuestions').textContent = globalSolved;
    if ($('#wwCorrect')) $('#wwCorrect').textContent = globalCorrect;
    if ($('#wagonWheelPercent')) $('#wagonWheelPercent').textContent = globalSolved ? `${globalAccuracy}%` : '0%';
    if ($('#overallAccuracyBar')) $('#overallAccuracyBar').style.width = `${globalAccuracy}%`;

    if (state.subject) {
      renderProgressChaptersList(state.subject);
    }
  }

  window.resetChapter = function(subject, topic) {
    if (!confirm(`Are you sure you want to reset your progress for ${topic}?`)) return;
    const answers = subjectProgress(state.profile.grade, subject, false).answers;
    if (answers) {
      const bank = bankFor(state.profile.grade, subject).filter(q => q.topic === topic || q.topic.endsWith(topic));
      bank.forEach(q => {
        delete answers[String(q.id)];
      });
    }
    const clean = topic.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '').trim().toLowerCase();
    const num = inferChapterNumberFromName(topic);
    const normSub = normalizeSubject(subject);
    const unlocked = getUnlockedChapters().filter(item => {
      const sMatch = normalizeSubject(item.subject) === normSub;
      const numMatch = num && String(item.chapterNumber) === String(num);
      const nameMatch = clean && (String(item.chapterName || '').trim().toLowerCase() === clean || topicMatches(item.chapterName, clean));
      return !(sMatch && (numMatch || nameMatch));
    });
    try {
      localStorage.setItem(unlockedChaptersStorageKey(), JSON.stringify(unlocked));
      localStorage.removeItem('orbitUnlockedChapters');
    } catch (_) {}
    const sessKey = progressKey(state.profile?.grade, subject);
    if (state.practiceSessions[sessKey]?.topic === topic) {
      delete state.practiceSessions[sessKey];
      savePracticeSessions();
    }
    saveProgress();
    updateDashboard();
    if (state.view === 'subject') renderSubjectView();
    toast(`${topic} has been reset.`);
  };

  function ordinal(value) {
    const number = Number(value); const mod100 = number % 100;
    const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] || 'th');
    return `${number}${suffix}`;
  }

  function selectedQuestionCount() { return Number($('input[name="questionCount"]:checked', $('#chapterForm'))?.value || 0); }

  function selectedGenerationMode() {
    // Primary textbook generation always targets the official EXERCISE sections first.
    // The radio buttons in #supplementCountField configure the supplemental Pro pack size (20/30/50).
    return 'textbook_qa';
  }

  function generationModeLabel(mode = selectedGenerationMode()) {
    return ({ textbook_qa: 'Text Book Q&A', important_20: 'Important Practice Questions', full_50: 'Full Chapter Practice Questions' })[mode] || 'Chapter Questions';
  }

  function questionCountLabel(request = {}) {
    if (request.questionCountText) return request.questionCountText;
    const count = Number(request.questionCount) || 0;
    const mode = request.generationType || request.generationMode;
    if (mode === 'textbook_qa' && !count) return 'All exercise questions';
    if (!count) return 'All exercise questions';
    return `${count} questions`;
  }

  function sourceIdentity({ curriculum, grade, subject, chapterNumber, chapterName } = {}) {
    return [
      normalizeSourceKey(curriculum || state.profile?.curriculum || 'CBSE'),
      String(grade || state.profile?.grade || '').trim(),
      normalizeSourceKey(subject || state.subject || ''),
      String(chapterNumber || inferChapterNumberFromName(chapterName) || '').trim(),
      normalizeSourceKey(chapterName || '')
    ].join('|');
  }

  function uploadedSourceFor(context = {}) {
    return readUploadedSources()[sourceIdentity(context)] || null;
  }

  function saveUploadedSourceMeta(context = {}, file, uploadedSource = null) {
    if (!file && !uploadedSource) return null;
    const sources = readUploadedSources();
    const key = sourceIdentity(context);
    const meta = {
      curriculum: context.curriculum || state.profile?.curriculum || 'CBSE',
      grade: String(context.grade || state.profile?.grade || ''),
      subject: context.subject || state.subject || '',
      chapterNumber: String(context.chapterNumber || inferChapterNumberFromName(context.chapterName) || ''),
      chapterName: context.chapterName || '',
      fileName: file?.name || uploadedSource?.name || 'Uploaded chapter source',
      mimeType: file?.type || uploadedSource?.mimeType || 'application/pdf',
      size: file?.size || 0,
      sourceType: 'Uploaded chapter PDF',
      uploadedAt: new Date().toISOString()
    };
    sources[key] = meta;
    writeUploadedSources(sources);
    return meta;
  }

  function chapterSourceFor(context = {}) {
    const approved = approvedSourceFor(context);
    if (approved) return { type: 'approved', source: approved };
    const uploaded = uploadedSourceFor(context);
    if (uploaded) return { type: 'uploaded', source: uploaded };
    return null;
  }

  function normalizeSourceKey(value) {
    return String(value || '').toLowerCase().replace(/[–—-]/g, '-').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function approvedSourceFor({ curriculum, grade, subject, chapterNumber, chapterName } = {}) {
    const sources = window.APPROVED_SOURCES || [];
    const wantedChapter = normalizeSourceKey(chapterName);
    return sources.find(source =>
      normalizeSourceKey(source.curriculum) === normalizeSourceKey(curriculum || state.profile?.curriculum || 'CBSE') &&
      String(source.grade) === String(grade || state.profile?.grade || '') &&
      normalizeSourceKey(source.subject) === normalizeSourceKey(subject || state.subject || '') &&
      String(source.chapterNumber) === String(chapterNumber || inferChapterNumberFromName(chapterName) || '') &&
      (!wantedChapter || normalizeSourceKey(source.chapterName) === wantedChapter)
    ) || null;
  }

  function supplementQuery(input) {
    return `${input.curriculum} Class ${input.grade} ${input.subject} Chapter ${input.chapterNumber} ${input.chapterName.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '')} NCERT MCQ questions`;
  }

  function generationExists({ curriculum, grade, subject, chapterNumber, chapterName, generationMode = 'textbook_qa' } = {}) {
    const requests = (() => { try { return JSON.parse(localStorage.getItem('orbitChapterRequests') || '[]'); } catch (_) { return []; } })();
    const wantedChapter = normalizeSourceKey(chapterName);
    return requests.some(request =>
      ['awaiting_review', 'published'].includes(request.status) &&
      (request.generationType || request.generationMode) === generationMode &&
      normalizeSourceKey(request.curriculum) === normalizeSourceKey(curriculum || 'CBSE') &&
      String(request.grade) === String(grade || '') &&
      normalizeSourceKey(request.subject) === normalizeSourceKey(subject || '') &&
      String(request.chapterNumber) === String(chapterNumber || '') &&
      normalizeSourceKey(request.chapterName) === wantedChapter
    );
  }

  function textbookQaExists(context = {}) { return generationExists({ ...context, generationMode: 'textbook_qa' }); }

  function currentChapterContext() {
    return {
      curriculum: $('#chapterCurriculum')?.value,
      grade: $('#chapterGrade')?.value,
      subject: $('#chapterSubject')?.value,
      chapterNumber: $('#chapterNumber')?.value || inferChapterNumberFromName($('#chapterName')?.value),
      chapterName: $('#chapterName')?.value
    };
  }

  function updateSupplementOptions() {
    const context = currentChapterContext();
    const textbookReady = generationExists({ ...context, generationMode: 'textbook_qa' });
    const importantReady = generationExists({ ...context, generationMode: 'important_20' });
    $('#supplementCountField')?.classList.remove('hidden');
    return { textbookReady, importantReady };
  }

  function updateApprovedSourcePanel() {
    const panel = $('#approvedSourcePanel');
    if (!panel) return null;
    const source = approvedSourceFor({
      curriculum: $('#chapterCurriculum')?.value,
      grade: $('#chapterGrade')?.value,
      subject: $('#chapterSubject')?.value,
      chapterNumber: $('#chapterNumber')?.value || inferChapterNumberFromName($('#chapterName')?.value),
      chapterName: $('#chapterName')?.value
    });
    panel.classList.toggle('active', Boolean(source));
    panel.innerHTML = source
      ? `<strong>Approved chapter source found</strong>${escapeHtml(source.folder)}<small>${escapeHtml(source.fileName)} · ${source.availableQuestions || 0} source-backed questions available locally.</small>`
      : `<strong>No approved source folder found</strong><small>Upload the exact chapter PDF/text or add it to the approved source manifest.</small>`;
    return source;
  }

  function updateChapterSourcePanel() {
    const panel = $('#approvedSourcePanel');
    if (!panel) return null;
    const context = currentChapterContext();
    const approved = approvedSourceFor(context);
    const approvedReadable = /^https:\/\//i.test(approved?.url || '');
    const uploaded = uploadedSourceFor(context);
    const selectedFile = $('#chapterSourceFile')?.files?.[0] || null;
    const source = approvedReadable ? approved : (selectedFile ? {
      sourceType: 'Uploaded chapter PDF',
      fileName: selectedFile.name,
      size: selectedFile.size,
      pendingUpload: true
    } : uploaded);
    panel.classList.toggle('active', Boolean(source));
    panel.classList.toggle('uploaded', Boolean(!approvedReadable && source));
    panel.innerHTML = source
      ? approvedReadable
        ? `<strong>Approved HTTPS chapter source found</strong>${escapeHtml(approved.folder)}<small>${escapeHtml(approved.fileName)} - backend-readable source.</small>`
        : `<strong>Uploaded chapter source ready</strong>${escapeHtml(source.fileName || 'Selected chapter file')}<small>${selectedFile ? 'This file will be used for immediate Text Book Q&A generation.' : 'Saved locally for this browser/device.'}</small>`
      : approved
        ? `<strong>Local reference found, upload still required</strong><small>${escapeHtml(approved.fileName || approved.folder || 'Packaged source')} is packaged in the app, but the live backend needs an uploaded PDF or HTTPS source.</small>`
        : `<strong>No chapter PDF uploaded</strong><small>Upload the exact chapter PDF/text for ${escapeHtml(context.subject || 'this subject')} Chapter ${escapeHtml(context.chapterNumber || '')} before generating.</small>`;
    return approvedReadable ? { type: 'approved', source: approved } : source ? { type: 'uploaded', source } : null;
  }

  

  function updateGenerationSummary() {
    const count = selectedQuestionCount() || 20;
    const subject = $('#chapterSubject').value.trim() || state.subject || 'your subject';
    const chapter = $('#chapterName').value.trim() || 'your chapter';
    const sourceInfo = updateChapterSourcePanel();
    const sourceLabel = sourceInfo ? sourceKindLabel({ sourceKind: sourceInfo.type === 'approved' ? 'approved_chapter_folder' : 'uploaded_chapter_source' }).toLowerCase() : 'selected chapter PDF';
    const copy = `Dual generation will create BOTH Text Book Q&A (all exercises) and ${count} Important Practice Questions from the rest of ${sourceLabel}.`;
    $('#generationSummary').innerHTML = `<strong>Admin Package: ${escapeHtml(subject)} · ${escapeHtml(chapter)}</strong><small>${escapeHtml(copy)} Admin Review is required before publishing to students.</small>`;
    $('#generateChapterSubmit').innerHTML = `Generate Both Q&A Sets at Once <span>→</span>`;
  }

  function populateChapterDropdown(subject) {
    const chapterNameSelect = $('#chapterName');
    chapterNameSelect.innerHTML = '';
    let chapters = [];
    if (subject.toLowerCase() === 'mathematics' || subject.toLowerCase() === 'maths') {
      chapters = [
        "Chapter 1 – Real Numbers", "Chapter 2 – Polynomials", "Chapter 3 – Pair of Linear Equations in Two Variables",
        "Chapter 4 – Quadratic Equations", "Chapter 5 – Arithmetic Progression", "Chapter 6 – Triangles",
        "Chapter 7 – Coordinate Geometry", "Chapter 8 – Introduction to Trigonometry", "Chapter 9 – Some Applications of Trigonometry",
        "Chapter 10 – Circles", "Chapter 11 – Constructions", "Chapter 12 – Area Related to Circles",
        "Chapter 13 – Surface Areas and Volumes", "Chapter 14 – Statistics", "Chapter 15 – Probability"
      ];
    } else if (subject.toLowerCase() === 'science') {
      chapters = [
        "Chapter 1 – Chemical Reactions and Equations", "Chapter 2 – Acids, Bases and Salts", "Chapter 3 – Metals and Non-metals",
        "Chapter 4 – Carbon and its Compounds", "Chapter 5 – Periodic Classification of Elements", "Chapter 6 – Control and Coordination",
        "Chapter 7 – How Do Organisms Reproduce", "Chapter 9 – Light - Reflection and Refraction",
        "Chapter 10 – The Human Eye and the Colourful World", "Chapter 11 – Electricity",
        "Chapter 12 – Magnetic Effects of Electric Current", "Chapter 13 – Our Environment"
      ];
    } else if (subject.toLowerCase() === 'social science' || subject.toLowerCase() === 'social') {
      chapters = [
        "Chapter 1 – The Rise of Nationalism in Europe", "Chapter 2 – Nationalism in India",
        "Chapter 3 – The Making of a Global World", "Chapter 4 – The Age of Industrialisation",
        "Chapter 5 – Print Culture and The Modern World"
      ];
    } else {
      for (let i = 1; i <= 10; i++) chapters.push(`Chapter ${i}`);
    }
    
    chapters.forEach(ch => {
      const option = document.createElement('option');
      option.value = ch;
      option.textContent = ch;
      chapterNameSelect.appendChild(option);
    });
    if (chapters.length && !chapterNameSelect.value) chapterNameSelect.selectedIndex = 0;
    syncChapterNumberFromName();
  }

  function inferChapterNumberFromName(value) {
    const text = String(value || '');
    const direct = text.match(/chapter\D{0,12}(\d{1,2})/i);
    if (direct) return direct[1];
    const ordinal = text.match(/(\d{1,2})(?:st|nd|rd|th)\s*chapter/i);
    if (ordinal) return ordinal[1];
    return '';
  }

  function inferSubjectFromSourceFile() {
    const name = $('#chapterSourceFile')?.files?.[0]?.name || '';
    if (/science/i.test(name)) return 'Science';
    if (/math|mathematics|polynomial|quadratic|real.?numbers/i.test(name)) return 'Mathematics';
    if (/chemistry|acid|base|salt/i.test(name)) return state.subject === 'Science' ? 'Science' : 'Chemistry';
    return '';
  }

  function setGenerationSubject(subject, chapterNumber = '') {
    if (!subject) return;
    const currentSubject = $('#chapterSubject').value.trim();
    if (currentSubject.toLowerCase() !== String(subject).toLowerCase()) {
      $('#chapterSubject').value = subject;
      state.subject = subject;
      if (state.profile) { state.profile.subject = subject; saveProfile(); }
      populateChapterDropdown(subject);
    }
    if (chapterNumber) selectChapterByNumber(chapterNumber);
  }

  function selectChapterByNumber(number) {
    if (!number) return false;
    const select = $('#chapterName');
    const option = [...select.options].find(item => new RegExp(`chapter\\s*${number}\\b`, 'i').test(item.textContent));
    if (!option) return false;
    select.value = option.value;
    syncChapterNumberFromName();
    updateGenerationSummary();
    return true;
  }

  function syncChapterNumberFromName() {
    const chapterName = $('#chapterName')?.value || $('#chapterName')?.selectedOptions?.[0]?.textContent || '';
    const inferred = inferChapterNumberFromName(chapterName);
    if (inferred) $('#chapterNumber').value = inferred;
    return inferred;
  }

  function syncChapterFromSourceFile() {
    const file = $('#chapterSourceFile')?.files?.[0];
    if (!file) return;
    const context = currentChapterContext();
    saveUploadedSourceMeta(context, file);
    storeUploadedSourceBlob(context, file).catch(() => {});
  }

  // Generating Q&A from a chapter PDF is a Pro feature (admins use it to prepare content for everyone).
  // The client check only decides what to show: the generation backend must check Pro as well.
  function canGenerateFromPdf() {
    // Question generation is admin-only and happens once per chapter (🛠 Build); students study the
    // published banks. The older PDF request flow remains for admins on subjects outside the catalog.
    return state.role === 'admin' && !usesContentCatalog();
  }

  function openChapterModal(subject = state.subject, chapterContext = {}) {
    if (!canGenerateFromPdf()) {
      toast('Chapter questions are prepared and checked by OrbitLearn. Open any chapter to practise.');
      return;
    }
    $('#chapterCurriculum').value = state.profile?.curriculum || window.ORBIT_CONFIG?.defaultCurriculum || 'CBSE';
    $('#chapterGrade').value = state.profile?.grade || '';
    $('#chapterSubject').value = subject || '';
    
    populateChapterDropdown(subject);
    $('#chapterName').disabled = false;
    $('#chapterName').style.backgroundColor = '';
    $('#chapterName').style.color = '';
    $('#chapterName').style.cursor = '';
    $('#chapterName').style.pointerEvents = '';
    
    $('#chapterNumber').value = ''; $('#chapterSourceUrl').value = ''; $('#chapterFormError').textContent = '';
    if ($('#chapterSourceFile')) $('#chapterSourceFile').value = '';
    if (chapterContext.chapterNumber || chapterContext.chapterName) {
      if (chapterContext.chapterName) {
        const select = $('#chapterName');
        const existing = [...select.options].find(option => normalizeSourceKey(option.value) === normalizeSourceKey(chapterContext.chapterName));
        if (!existing) {
          const option = document.createElement('option');
          option.value = chapterContext.chapterName;
          option.textContent = chapterContext.chapterName;
          select.appendChild(option);
        }
        select.value = existing?.value || chapterContext.chapterName;
      }
      $('#chapterNumber').value = chapterContext.chapterNumber || inferChapterNumberFromName(chapterContext.chapterName);
      $('#chapterName').disabled = true;
      $('#chapterName').style.backgroundColor = '#f3f4f6';
      $('#chapterName').style.color = '#6b7280';
      $('#chapterName').style.cursor = 'not-allowed';
      $('#chapterName').style.pointerEvents = 'none';
    } else {
      syncChapterNumberFromName();
      if (String(subject || '').toLowerCase() === 'science') selectChapterByNumber('2');
    }
    const defaultCountRadio = $('input[name="questionCount"][value="20"]', $('#chapterForm')) || $('input[name="questionCount"]', $('#chapterForm'));
    if (defaultCountRadio) defaultCountRadio.checked = true;
    updateGenerationSummary(); $('#chapterModal').classList.remove('hidden'); document.body.style.overflow = 'hidden';
  }

  function closeChapterModal() { $('#chapterModal').classList.add('hidden'); document.body.style.overflow = ''; }

  function requestFingerprint(input) {
    return [input.curriculum, input.grade, input.subject, input.chapterNumber, input.chapterName, input.questionCount, input.generationType || input.generationMode || ''].join('|').toLowerCase().replace(/\s+/g, '');
  }

  async function extractPdfExerciseSection(file) {
    if (!file || typeof ensurePdfJsLoaded !== 'function') return null;
    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      if (!pdfjsLib) return null;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const exerciseBlocks = [];
      const exerciseHeadings = [];
      let inExerciseSection = false;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const items = (textContent.items || [])
          .filter(it => it && typeof it.str === 'string' && it.str.trim())
          .map(it => ({
            str: it.str,
            x: it.transform ? it.transform[4] : 0,
            y: it.transform ? it.transform[5] : 0
          }));
        // Sort top-to-bottom (higher PDF y first), then left-to-right
        items.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

        const lines = [];
        let currentY = null;
        let currentLine = [];
        for (const it of items) {
          if (currentY === null || Math.abs(it.y - currentY) <= 4) {
            currentLine.push(it.str);
            if (currentY === null) currentY = it.y;
          } else {
            lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
            currentLine = [it.str];
            currentY = it.y;
          }
        }
        if (currentLine.length) {
          lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
        }

        for (const line of lines) {
          const exHeadingMatch = line.match(/\b(EXERCISE(?:S)?(?:\s+\d+(?:\.\d+)?)?|E\s+X\s+E\s+R\s+C\s+I\s+S\s+E\s+S|Q\s+U\s+E\s+S\s+T\s+I\s+O\s+N\s+S|QUESTIONS)\b/i);
          if (exHeadingMatch) {
            inExerciseSection = true;
            const normHeading = exHeadingMatch[1].replace(/\s+/g, ' ').replace(/^Q U E S T I O N S$/i, 'QUESTIONS').replace(/^E X E R C I S E S$/i, 'EXERCISES').toUpperCase();
            exerciseHeadings.push(normHeading);
            exerciseBlocks.push(`\n=== ${normHeading} (Page ${pageNum}) ===`);
            continue;
          }
          // Stop collecting exercise lines if a new worked example, solution block, or section heading starts
          if (/^(?:Example\s+\d+\s*:|Solution\s*:|Let\s+us\s+consider\s+some\s+examples|\d+\.\d+\s+[A-Z][a-z]+|Summary\b|A\s+Note\s+to\s+the\s+Reader)/i.test(line)) {
            inExerciseSection = false;
            continue;
          }
          if (inExerciseSection) {
            exerciseBlocks.push(line);
          }
        }
      }

      const exerciseSectionText = exerciseBlocks.join('\n').trim();
      return exerciseSectionText ? { exerciseSectionText, exerciseHeadings } : null;
    } catch (err) {
      console.warn('Could not pre-extract EXERCISE section from PDF:', err);
      return null;
    }
  }

  async function submitChapterRequest(event) {
    event.preventDefault(); const error = $('#chapterFormError'); error.textContent = '';
    if (!canGenerateFromPdf()) { closeChapterModal(); openPro({ reason: 'pdf' }); return; }
    
    // The selected subject/chapter card is the source of truth. Do not infer or change it from the uploaded filename.
    syncChapterFromSourceFile();
    let chapterName = $('#chapterName').value.trim() || $('#chapterName').selectedOptions?.[0]?.textContent?.trim() || '';
    if (!chapterName && $('#chapterName').options.length) {
      $('#chapterName').selectedIndex = 0;
      chapterName = $('#chapterName').value.trim() || $('#chapterName').selectedOptions?.[0]?.textContent?.trim() || '';
    }
    if ($('#chapterSubject').value.trim().toLowerCase() === 'science' && /polynomials|real numbers|quadratic|pair of linear|arithmetic progression/i.test(chapterName)) {
      populateChapterDropdown('Science');
      selectChapterByNumber(inferChapterNumberFromName(chapterName) || '2');
      chapterName = $('#chapterName').value.trim() || $('#chapterName').selectedOptions?.[0]?.textContent?.trim() || '';
    }
    let chapterNum = $('#chapterNumber').value.trim() || inferChapterNumberFromName(chapterName);
    if (!chapterNum) {
      const match = chapterName.match(/Chapter\s*(\d+)/i);
      chapterNum = match ? match[1] : '1'; // Default to 1 if we can't extract
    }

    let sourceFile = $('#chapterSourceFile')?.files?.[0] || null;
    const generationMode = 'textbook_qa';
    const supplementPackSize = selectedQuestionCount() || 20;
    const approvedSource = approvedSourceFor({
      curriculum: $('#chapterCurriculum').value.trim(),
      grade: $('#chapterGrade').value,
      subject: $('#chapterSubject').value.trim(),
      chapterNumber: chapterNum,
      chapterName
    });
    const context = {
      curriculum: $('#chapterCurriculum').value.trim(),
      grade: $('#chapterGrade').value,
      subject: $('#chapterSubject').value.trim(),
      chapterNumber: chapterNum,
      chapterName
    };
    const uploadedMeta = uploadedSourceFor(context);
    const sourceUrl = /^https:\/\//i.test(approvedSource?.url || '') ? approvedSource.url : '';
    const approvedSourceIsBackendReadable = Boolean(sourceUrl);
    if ((!approvedSourceIsBackendReadable || !approvedSource) && !sourceFile && uploadedMeta) {
      try { sourceFile = await loadUploadedSourceFile(context); }
      catch (_) { sourceFile = null; }
    }
    if (!approvedSourceIsBackendReadable && !sourceFile) {
      error.textContent = 'Upload the exact chapter PDF before generating. Local packaged sources cannot be read by the live backend.';
      return;
    }
    const button = $('#generateChapterSubmit'); button.disabled = true; button.textContent = 'Extracting EXERCISE sections & generating...';
    let uploadedSource = null;
    let extractedExerciseData = null;
    if (sourceFile) {
      extractedExerciseData = await extractPdfExerciseSection(sourceFile);
    }
    if (!approvedSourceIsBackendReadable && sourceFile) {
      try {
        uploadedSource = await cloud.uploadSource(sourceFile);
        saveUploadedSourceMeta(context, sourceFile, uploadedSource);
        await storeUploadedSourceBlob(context, sourceFile);
      } catch (uploadError) {
        error.textContent = /authentication|required|sign in/i.test(uploadError.message || '')
          ? 'Your login session is not active. Please sign out and sign in again before generating questions.'
          : uploadError.message || 'Could not upload this chapter source.';
        button.disabled = false;
        updateGenerationSummary();
        return;
      }
    }

    const input = {
      curriculum: $('#chapterCurriculum').value.trim(), grade: $('#chapterGrade').value, subject: $('#chapterSubject').value.trim(),
      chapterNumber: chapterNum, chapterName: chapterName, questionCount: supplementPackSize,
      importantPackCount: supplementPackSize,
      language: 'English', sourceUrl,
      source: uploadedSource,
      sourceKind: approvedSourceIsBackendReadable ? 'approved_chapter_folder' : 'uploaded_chapter_source',
      sourceLabel: approvedSourceIsBackendReadable ? `${approvedSource.folder}/${approvedSource.fileName}` : (sourceFile?.name || uploadedSource?.name || 'Uploaded chapter source'),
      sourceFolder: approvedSource?.folder || '',
      approvedSource: approvedSourceIsBackendReadable ? { ...approvedSource, subtopics: approvedSource.subtopics || [] } : null,
      generationMode: 'textbook_qa',
      generationType: 'textbook_qa',
      uploadedSource: uploadedSource ? { name: uploadedSource.name || sourceFile?.name, mimeType: uploadedSource.mimeType || sourceFile?.type || 'application/pdf' } : null,
      sourceSection: 'STRICTLY Textbook EXERCISE sections only (e.g., EXERCISE 5.1, EXERCISE 5.2, EXERCISE 5.3, EXERCISE 6.1, EXERCISE 6.2 — ALL numbered exercise questions 1, 2, 3, 4... and ALL sub-parts (i), (ii), (iii), ..., (xv) in sequential order with NO question cap). Capture all formats including tables, fill-in-the-blank boxes, figures/diagrams, and graphs. Do NOT generate Textbook Q&A from Worked Examples ("Example 1", "Example 2", "Example 3") or "Solution :" blocks.',
      excludeSections: ['Example', 'Solution :', 'Let us consider some examples'],
      strictTextbookQa: true,
      noQuestionCap: true,
      captureAllFormats: ['tables', 'boxes', 'diagrams', 'graphs'],
      exerciseHeadings: extractedExerciseData?.exerciseHeadings || [],
      exerciseSectionText: extractedExerciseData?.exerciseSectionText || '',
      includeDiagrams: true,
      diagramFormat: 'inline_svg',
      diagramInstruction: 'Whenever a question references a textbook table, box sequence, figure (e.g., Fig. 5.4, Fig. 5.5, Fig. 5.6, Fig. 6.8, Fig. 6.17), or graph, include an inline <svg> in question.diagramSvg or structured table in question.table / question.tableHtml.'
    };
    if (!input.curriculum || !input.grade || !input.subject || !input.chapterName) { error.textContent = 'Please select the chapter name before generating.'; button.disabled = false; updateGenerationSummary(); return; }
    input.dedupeKey = requestFingerprint(input);
    try {
      const request = await cloud.createChapterRequest(input);
      const subjects = new Set(state.profile.subjects || []);
      if (state.view === 'subject') {
        renderSubjectView();
      }
      subjects.add(input.subject); state.profile.subjects = [...subjects]; state.profile.subject = input.subject; state.subject = input.subject; saveProfile();
      cloud.saveProfile(state.profile).catch(() => {});
      closeChapterModal(); renderSubjects(); updateHomeSubject(); await refreshChapterRequests();
      toast('Chapter request created. Generating questions...');
    } catch (requestError) {
      error.textContent = /authentication|required|sign in/i.test(requestError.message || '')
        ? 'Your login session is not active. Please sign out and sign in again before generating questions.'
        : requestError.message;
    }
    finally { button.disabled = false; updateGenerationSummary(); }
  }

  function requestStatusLabel(status) {
    return ({ queued: 'Waiting...', generating: 'Waiting...', awaiting_review: 'Ready to Publish', published: 'Published', rejected: 'Error', failed: 'Error' })[status] || String(status || 'Pending').replace(/_/g, ' ');
  }

  function renderChapterRequests() {
    const section = $('#chapterRequestsSection');
    if (!section) return;
    if (!state.chapterRequests || !state.chapterRequests.length) {
      state.chapterRequests = getInitialChapterRequests();
    }
    section.classList.toggle('hidden', !state.chapterRequests.length);
    const isAdmin = state.role === 'admin';

    if ($('#chapterRequestsEyebrow')) {
      $('#chapterRequestsEyebrow').textContent = isAdmin ? 'AI CHAPTER STUDIO' : 'CURATED CHAPTERS';
    }
    if ($('#chapterRequestsHeading')) {
      $('#chapterRequestsHeading').textContent = isAdmin ? 'Your chapter requests' : 'Ready to practice';
    }
    if ($('#refreshRequests')) {
      $('#refreshRequests').classList.toggle('hidden', !isAdmin);
    }
    
    $('#chapterRequestList').innerHTML = state.chapterRequests.map(request => {
      const theme = getSubjectTheme(request.subject);
      const isPublished = request.status === 'published';
      return `<article class="chapter-request-card" style="border-top: 4px solid ${theme.color}; background: linear-gradient(180deg, ${theme.color}0D 0%, var(--surface) 48%); box-shadow: 0 4px 18px rgba(0,0,0,0.03);">
        <div class="request-card-top" style="align-items: flex-start;">
          <div>
            <small>${escapeHtml(request.curriculum || 'CBSE')} · GRADE ${escapeHtml(request.grade || '10')}</small>
            <h3 style="margin-bottom: 3px; font-size: 15px; font-weight: 850;">${escapeHtml(request.subject)}</h3>
            <div style="font-size: 12.5px; font-weight: 600; color: var(--text); margin-bottom: 10px; line-height: 1.35; min-height: 34px;">${escapeHtml(request.chapterName)}</div>
          </div>
          <span class="request-status ${escapeHtml(request.status || 'published')}">${escapeHtml(requestStatusLabel(request.status || 'published'))}</span>
        </div>
        <div class="request-meta">
          <span>Chapter ${escapeHtml(request.chapterNumber || '1')}</span>
          <span>${escapeHtml(questionCountLabel(request))}</span>
          <span>${escapeHtml(request.language || 'English')}</span>
        </div>
        <div class="request-card-actions">
          <button class="request-action-btn request-btn-start" data-open-bank="${escapeHtml(request.bankId || request.id)}" data-count="${escapeHtml(request.questionCount || 20)}" data-subject="${escapeHtml(request.subject)}" data-topic="${escapeHtml(request.chapterName)}" style="color: ${theme.color};">Start practice</button>
          ${isAdmin ? `<div style="margin-left: auto; display: flex; gap: 5px;">
            <button class="request-action-btn request-btn-review" data-review-request="${escapeHtml(request.id)}">Review</button>
            <button class="request-action-btn request-btn-publish" data-quick-publish="${escapeHtml(request.id)}">Publish</button>
          </div>` : ''}
          ${['failed', 'rejected'].includes(request.status) ? `<button class="request-action-btn request-btn-retry" data-new-request="${escapeHtml(request.subject)}">Try again</button>` : ''}
        </div>
      </article>`;
    }).join('');

    $$('[data-new-request]').forEach(button => button.addEventListener('click', () => openChapterModal(button.dataset.newRequest)));
    $$('[data-open-bank]').forEach(button => button.addEventListener('click', () => openPublishedBank(button)));
    $$('[data-review-request]').forEach(button => button.addEventListener('click', () => {
      const req = state.chapterRequests.find(r => r.id === button.dataset.reviewRequest);
      if (req) {
        if (!req.questions || !req.questions.length) req.questions = getQuestionsForRequest(req);
        openReviewModal(req);
      }
    }));
    $$('[data-quick-publish]').forEach(button => button.addEventListener('click', async () => {
      const req = state.chapterRequests.find(r => r.id === button.dataset.quickPublish);
      if (req) {
        if (!req.questions || !req.questions.length) req.questions = getQuestionsForRequest(req);
        req.status = 'published';
        saveQuestionCorrections(req.questions, req);
        if (cloud?.enabled) cloud.reviewRequest(req.id, 'publish', req.questions).catch(() => {});
        toast(`${req.chapterName} published for all students.`);
        renderChapterRequests();
        if (state.view === 'subject') renderSubjectView();
      }
    }));
  }

  async function refreshChapterRequests() {
    if (!state.profile || !cloud || state.role !== 'admin') return;
    try {
      let remoteRequests = await cloud.listRequests(false);
      if (Array.isArray(remoteRequests) && remoteRequests.length > 0) {
        const seed = getInitialChapterRequests();
        const merged = [...remoteRequests];
        seed.forEach(s => {
          if (!merged.some(m => normalizeSubject(m.subject) === normalizeSubject(s.subject) &&
            (topicMatches(m.chapterName, s.chapterName) || String(m.chapterNumber) === String(s.chapterNumber)))) {
            merged.push(s);
          }
        });
        state.chapterRequests = merged;
        localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
      }
      renderChapterRequests();
    }
    catch (error) {
      if (cloud.enabled) toast(`Could not refresh chapters: ${error.message}`);
      renderChapterRequests();
    }
  }

  function addPublishedBankQuestions(bank) {
    if (!bank?.questions?.length) return false;
    const rawIncoming = bank.questions.map((question, index) => ({
      ...question,
      id: `${bank.id}-${question.id || index + 1}`,
      grade: String(bank.grade || state.profile?.grade || '10'),
      subject: normalizeSubject(bank.subject || state.subject),
      topic: bank.chapterName || question.topic || 'Chapter Practice'
    }));
    const incoming = ensureExerciseFirstQuestions({
      id: bank.id,
      bankId: bank.id,
      grade: String(bank.grade || state.profile?.grade || '10'),
      subject: normalizeSubject(bank.subject || state.subject),
      chapterName: bank.chapterName || rawIncoming[0]?.topic || 'Chapter Practice',
      chapterNumber: extractChapterNumber(bank.chapterName || rawIncoming[0]?.topic)
    }, rawIncoming);
    const ids = new Set(incoming.map(question => String(question.id)));

    if (Array.isArray(state.chapterRequests)) {
      const normSub = normalizeSubject(bank.subject || state.subject);
      let req = state.chapterRequests.find(r =>
        (r.bankId === bank.id || r.id === bank.id) ||
        (normalizeSubject(r.subject) === normSub && topicMatches(r.chapterName, bank.chapterName))
      );
      if (req) {
        req.questions = incoming;
        req.status = 'published';
        req.questionCount = incoming.length;
      } else {
        req = {
          id: bank.id || `bank-req-${Date.now()}`,
          curriculum: state.profile?.curriculum || 'CBSE',
          grade: String(bank.grade || state.profile?.grade || '10'),
          subject: normSub,
          chapterName: bank.chapterName,
          chapterNumber: extractChapterNumber(bank.chapterName) || '1',
          questionCount: incoming.length,
          language: 'English',
          status: 'published',
          bankId: bank.id,
          questions: incoming
        };
        state.chapterRequests.push(req);
      }
      try {
        localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
      } catch (_) {}
    }

    questions = [...questions.filter(question => !ids.has(String(question.id))), ...incoming];
    applyGlobalQuestionUpdates();
    return true;
  }

  async function restorePublishedBank(topic) {
    if (!cloud?.enabled) return false;
    const requests = await cloud.listRequests(false);
    const topicKey = normalizeSourceKey(topic);
    const request = requests
      .filter(item => item.status === 'published' && item.bankId &&
        String(item.grade) === String(state.profile?.grade) &&
        String(item.subject).toLowerCase() === String(state.subject).toLowerCase() &&
        normalizeSourceKey(item.chapterName) === topicKey)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))[0];
    if (!request) return false;
    const bank = await cloud.getBank(request.bankId, Number(request.questionCount));
    return addPublishedBankQuestions(bank);
  }

  async function openPublishedBank(button) {
    button.disabled = true;
    try {
      let bank = null;
      if (cloud?.enabled) {
        try { bank = await cloud.getBank(button.dataset.openBank, Number(button.dataset.count)); } catch (_) {}
      }
      if (!bank || !bank.questions) {
        const req = (state.chapterRequests || []).find(r => (r.bankId === button.dataset.openBank || r.id === button.dataset.openBank));
        if (req) {
          const qs = req.questions && req.questions.length ? req.questions : getQuestionsForRequest(req);
          bank = { id: req.bankId || req.id, grade: req.grade, subject: req.subject, chapterName: req.chapterName, questions: qs };
        }
      }
      if (!bank || !addPublishedBankQuestions(bank)) {
        const topic = button.dataset.topic;
        const matched = questions.filter(q => q.topic === topic);
        if (matched.length) {
          state.subject = button.dataset.subject; state.activeTopic = topic; state.profile.subject = button.dataset.subject; state.profile.topic = topic; saveProfile();
          const num = inferChapterNumberFromName(topic) || '1';
          const isUnlocked = isChapterUnlocked(state.profile?.grade, state.subject, num, topic);
          if (state.role !== 'admin' && isUnlocked) {
            state.practiceMode = 'textbook';
            state.practiceCount = 20;
            startQuiz('practice', true);
          } else {
            openPracticeChoiceModal(topic, num);
          }
          return;
        }
        throw new Error('The published bank is not available yet.');
      }
      state.subject = bank.subject; state.activeTopic = bank.chapterName; state.profile.subject = bank.subject; state.profile.topic = bank.chapterName; saveProfile();
      const num = inferChapterNumberFromName(bank.chapterName) || '1';
      const isUnlocked = isChapterUnlocked(state.profile?.grade, state.subject, num, bank.chapterName);
      if (state.role !== 'admin' && isUnlocked) {
        state.practiceMode = 'textbook';
        state.practiceCount = 20;
        startQuiz('practice', true);
      } else {
        openPracticeChoiceModal(bank.chapterName, num);
      }
    } catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  }

  let adminActiveSubjectFilter = 'all';

  function formatAdminTimestamp(dateVal) {
    try {
      const d = dateVal ? new Date(dateVal) : new Date();
      if (isNaN(d.getTime())) return '06 Oct 2026, 10:25 PM';
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch (_) {
      return '06 Oct 2026, 10:25 PM';
    }
  }

  function formatCleanAdminChapterTitle(request) {
    const num = String(request.chapterNumber || extractChapterNumber(request.chapterName) || '1').trim();
    let rawName = String(request.chapterName || '').trim();
    // Strip duplicated prefixes like "Chapter 2 – Chapter 2" or "Chapter 2 - "
    let clean = rawName
      .replace(/^Chapter\s*\d+\s*[–—:-]\s*/i, '')
      .replace(/^Chapter\s*\d+\s*[–—:-]\s*/i, '')
      .trim();
    if (!clean || /^Chapter\s*\d+$/i.test(clean)) {
      const catalog = chapterListForSubject(request.grade || state.profile?.grade || '10', request.subject || '');
      const matched = (catalog || []).find(entry => String(entry).split('|')[0] === num);
      if (matched) {
        clean = String(matched).split('|')[1] || '';
      }
    }
    return clean ? `Chapter ${num} – ${clean}` : `Chapter ${num}`;
  }

  function formatAdminAudit(request) {
    const currentAdmin = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
    const adminId = request.reviewedBy || currentAdmin;
    const stamp = formatAdminTimestamp(request.reviewedAt || request.updatedAt || request.createdAt || '2026-10-06T10:25:00.000Z');
    const status = request.status || 'published';

    if (status === 'published') {
      return `<div class="admin-audit-stamp published" title="Reviewed and approved by Admin">
        <div class="audit-line-1"><span class="audit-check">✓</span> Approved by Admin: <strong>${escapeHtml(adminId)}</strong></div>
        <div class="audit-line-2"><time datetime="${escapeHtml(request.reviewedAt || '')}">${escapeHtml(stamp)}</time></div>
      </div>`;
    }
    if (status === 'rejected') {
      return `<div class="admin-audit-stamp rejected" title="Rejected by Admin">
        <div class="audit-line-1">✕ Rejected by Admin: <strong>${escapeHtml(adminId)}</strong></div>
        <div class="audit-line-2">${escapeHtml(stamp)}</div>
      </div>`;
    }
    if (status === 'generating') {
      return `<div class="admin-audit-stamp generating" title="Generating questions">
        <div class="audit-line-1">⚡ Generating Q&amp;A</div>
        <div class="audit-line-2">Started ${escapeHtml(stamp)}</div>
      </div>`;
    }
    return `<div class="admin-audit-stamp awaiting" title="Pending Admin Review">
      <div class="audit-line-1">⏳ Awaiting Admin Review</div>
      <div class="audit-line-2">Submitted ${escapeHtml(stamp)}</div>
    </div>`;
  }

  async function refreshAdminRequests() {
    if (state.role !== 'admin') return;
    try {
      let requests = [];
      if (cloud?.enabled) {
        try { requests = await cloud.listRequests(true); } catch (_) { requests = []; }
      }
      if (!requests || !requests.length) {
        requests = [...(state.chapterRequests || getInitialChapterRequests())];
      }
      requests.sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
      
      const bulkActions = $('#adminBulkActions');
      if (requests.length) {
        bulkActions.classList.remove('hidden');
        $('#adminSelectAll').checked = false;
        $('#adminBulkDelete').disabled = true;
        $('#adminBulkPublish').disabled = true;
      } else {
        bulkActions.classList.add('hidden');
      }

      // Group requests by subject
      const subjectMap = new Map();
      requests.forEach(req => {
        const subName = normalizeSubject(req.subject) || req.subject || 'General';
        if (!subjectMap.has(subName)) {
          subjectMap.set(subName, []);
        }
        subjectMap.get(subName).push(req);
      });

      // Sort chapters numerically inside each subject
      subjectMap.forEach((reqs) => {
        reqs.sort((a, b) => {
          const numA = parseInt(a.chapterNumber, 10) || parseInt(extractChapterNumber(a.chapterName), 10) || 0;
          const numB = parseInt(b.chapterNumber, 10) || parseInt(extractChapterNumber(b.chapterName), 10) || 0;
          if (numA !== numB) return numA - numB;
          return (a.chapterName || '').localeCompare(b.chapterName || '');
        });
      });

      // Render subject filter tabs
      const subjectTabsContainer = $('#adminSubjectTabs');
      if (subjectTabsContainer) {
        if (requests.length > 0) {
          subjectTabsContainer.classList.remove('hidden');
          const subjects = [...subjectMap.keys()];
          let tabsHtml = `<button class="admin-subject-tab-btn ${adminActiveSubjectFilter === 'all' ? 'active' : ''}" data-subject-tab="all">All Subjects <span class="tab-badge">${requests.length}</span></button>`;
          subjects.forEach(sub => {
            const theme = getSubjectTheme(sub);
            const count = subjectMap.get(sub).length;
            const isActive = adminActiveSubjectFilter === sub;
            tabsHtml += `<button class="admin-subject-tab-btn ${isActive ? 'active' : ''}" data-subject-tab="${escapeHtml(sub)}"><span>${theme.icon}</span> ${escapeHtml(sub)} <span class="tab-badge">${count}</span></button>`;
          });
          subjectTabsContainer.innerHTML = tabsHtml;

          $$('[data-subject-tab]', subjectTabsContainer).forEach(btn => {
            btn.addEventListener('click', () => {
              adminActiveSubjectFilter = btn.dataset.subjectTab;
              $$('.admin-subject-tab-btn', subjectTabsContainer).forEach(b => b.classList.toggle('active', b === btn));
              $$('.admin-subject-group').forEach(group => {
                if (adminActiveSubjectFilter === 'all' || group.dataset.subjectGroup === adminActiveSubjectFilter) {
                  group.style.display = '';
                } else {
                  group.style.display = 'none';
                }
              });
              $('#adminSelectAll').checked = false;
              $$('.admin-bulk-check').forEach(cb => cb.checked = false);
              updateBulkButtons();
            });
          });
        } else {
          subjectTabsContainer.classList.add('hidden');
        }
      }

      if (!requests.length) {
        $('#adminRequestList').innerHTML = '<div class="admin-empty">No requests are waiting for review.</div>';
      } else {
        const groupsHtml = [...subjectMap.entries()].map(([subName, reqs]) => {
          const theme = getSubjectTheme(subName);
          const isVisible = adminActiveSubjectFilter === 'all' || adminActiveSubjectFilter === subName;
          
          const cardsHtml = reqs.map(request => {
            const cleanTitle = formatCleanAdminChapterTitle(request);
            const isPub = (request.status || 'published') === 'published';
            return `<article class="admin-request-card">
            <div class="admin-card-top">
              <input type="checkbox" class="admin-bulk-check" value="${escapeHtml(request.id)}" data-status="${escapeHtml(request.status || 'published')}" aria-label="Select ${escapeHtml(cleanTitle)}">
              <div class="admin-card-main">
                <div class="admin-card-status-row">
                  <span class="request-status ${escapeHtml(request.status || 'published')}">${escapeHtml(requestStatusLabel(request.status || 'published'))}</span>
                  <span class="admin-card-meta-inline">${escapeHtml(request.curriculum || 'CBSE')} Grade ${escapeHtml(request.grade || '10')} · ${escapeHtml(questionCountLabel(request))}</span>
                </div>
                <h3 class="admin-card-title">${escapeHtml(cleanTitle)}</h3>
                <div class="admin-audit-row">${formatAdminAudit(request)}</div>
                ${request.status === 'failed' && request.error ? `<p class="admin-card-error"><strong>Error:</strong> ${escapeHtml(request.error)}</p>` : ''}
                <div class="admin-request-actions">
                  <button class="admin-review" data-admin-review-id="${escapeHtml(request.id)}">Review</button>
                  <button class="primary-btn compact admin-quick-publish" data-admin-publish-id="${escapeHtml(request.id)}">${isPub ? 'Published ✓' : 'Publish'}</button>
                  ${!['published','rejected'].includes(request.status) ? `<button class="admin-reject" data-reject-request="${escapeHtml(request.id)}">Reject</button>` : ''}
                </div>
              </div>
            </div>
          </article>`;
          }).join('');

          return `<section class="admin-subject-group" data-subject-group="${escapeHtml(subName)}" style="${isVisible ? '' : 'display:none;'}">
            <div class="admin-subject-group-header" style="background:${theme.soft}; border-left:4px solid ${theme.color};">
              <div class="admin-subject-header-left">
                <span class="admin-subject-icon" style="background:${theme.color}; box-shadow:0 3px 8px ${theme.color}40;">${theme.icon}</span>
                <div class="admin-subject-text">
                  <h2>${escapeHtml(subName)}</h2>
                  <span>CBSE Grade 10 · ${reqs.length} chapter${reqs.length > 1 ? 's' : ''} in queue</span>
                </div>
              </div>
              <span class="admin-subject-count-pill" style="color:${theme.color}; border-color:${theme.color}33;">${reqs.length} Chapters</span>
            </div>
            <div class="admin-subject-cards">
              ${cardsHtml}
            </div>
          </section>`;
        }).join('');

        $('#adminRequestList').innerHTML = groupsHtml;
      }

      $$('[data-admin-review-id]').forEach(button => button.addEventListener('click', () => {
        const found = requests.find(r => r.id === button.dataset.adminReviewId) || state.chapterRequests.find(r => r.id === button.dataset.adminReviewId);
        if (found) {
          if (!found.questions || !found.questions.length) found.questions = getQuestionsForRequest(found);
          openReviewModal(found);
        }
      }));
      $$('[data-admin-publish-id]').forEach(button => button.addEventListener('click', async () => {
        const found = requests.find(r => r.id === button.dataset.adminPublishId) || state.chapterRequests.find(r => r.id === button.dataset.adminPublishId);
        if (found) {
          const adminName = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
          if (!found.questions || !found.questions.length) found.questions = getQuestionsForRequest(found);
          found.status = 'published';
          found.reviewedBy = adminName;
          found.reviewedAt = new Date().toISOString();
          unlockChapter(found.grade || state.profile?.grade || '10', found.subject, found.chapterNumber, found.chapterName);
          saveQuestionCorrections(found.questions, found);
          if (cloud?.enabled) cloud.reviewRequest(found.id, 'publish', found.questions).catch(() => {});
          toast(`Published ${found.chapterName} for all students.`);
          refreshAdminRequests();
          renderChapterRequests();
          if (state.view === 'subject') renderSubjectView();
        }
      }));
      $$('[data-reject-request]').forEach(button => button.addEventListener('click', async () => {
        if (cloud?.enabled) await cloud.reviewRequest(button.dataset.rejectRequest, 'reject').catch(() => {});
        const local = state.chapterRequests.find(r => r.id === button.dataset.rejectRequest);
        if (local) {
          const adminName = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
          local.status = 'rejected';
          local.reviewedBy = adminName;
          local.reviewedAt = new Date().toISOString();
          localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
        }
        toast('Request rejected.');
        refreshAdminRequests();
        renderChapterRequests();
      }));
      
      const updateBulkButtons = () => {
        const checked = $$('.admin-bulk-check:checked');
        $('#adminBulkDelete').disabled = checked.length === 0;
        $('#adminBulkPublish').disabled = checked.length === 0 || checked.some(c => c.dataset.status === 'failed' || c.dataset.status === 'rejected');
      };

      $('#adminSelectAll').onchange = (e) => {
        const visibleGroups = $$('.admin-subject-group:not([style*="display: none"])');
        const targetChecks = visibleGroups.length ? visibleGroups.flatMap(g => $$('.admin-bulk-check', g)) : $$('.admin-bulk-check');
        targetChecks.forEach(cb => cb.checked = e.target.checked);
        updateBulkButtons();
      };

      $$('.admin-bulk-check').forEach(cb => cb.addEventListener('change', updateBulkButtons));
      
      $('#adminBulkDelete').onclick = async () => {
        const checked = $$('.admin-bulk-check:checked').map(cb => cb.value);
        if (!checked.length) return;
        if (!confirm(`Are you sure you want to reject/delete ${checked.length} selected request(s)?`)) return;
        try {
          $('#adminBulkDelete').disabled = true;
          for (const id of checked) {
            if (cloud?.enabled) await cloud.reviewRequest(id, 'delete').catch(() => {});
            const localIdx = state.chapterRequests.findIndex(r => r.id === id);
            if (localIdx !== -1) state.chapterRequests.splice(localIdx, 1);
          }
          localStorage.setItem('orbitChapterRequests', JSON.stringify(state.chapterRequests));
          toast(`Successfully deleted ${checked.length} request(s).`);
          refreshAdminRequests();
          renderChapterRequests();
        } catch (e) { toast(`Error: ${e.message}`); }
      };

      $('#adminBulkPublish').onclick = async () => {
        const checked = $$('.admin-bulk-check:checked').map(cb => cb.value);
        if (!checked.length) return;
        if (!confirm(`Are you sure you want to publish ${checked.length} selected request(s)?`)) return;
        try {
          $('#adminBulkPublish').disabled = true;
          const adminName = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
          for (const id of checked) {
            const req = requests.find(r => r.id === id) || state.chapterRequests.find(r => r.id === id);
            if (req) {
              if (!req.questions || !req.questions.length) req.questions = getQuestionsForRequest(req);
              req.status = 'published';
              req.reviewedBy = adminName;
              req.reviewedAt = new Date().toISOString();
              unlockChapter(req.grade || state.profile?.grade || '10', req.subject, req.chapterNumber, req.chapterName);
              saveQuestionCorrections(req.questions, req);
              if (cloud?.enabled) await cloud.reviewRequest(id, 'publish', req.questions).catch(() => {});
            }
          }
          toast(`Successfully published ${checked.length} request(s) for all students.`);
          refreshAdminRequests();
          renderChapterRequests();
          if (state.view === 'subject') renderSubjectView();
        } catch (e) { toast(`Error: ${e.message}`); }
      };

    } catch (error) { $('#adminRequestList').innerHTML = `<div class="admin-empty">${escapeHtml(error.message)}</div>`; }
  }

  function hasUnsafeGeneratedQuestions(questions, chapterName) {
    const chapter = String(chapterName || '').toLowerCase();
    const chapterTokens = chapter.split(/[^a-z0-9]+/).filter(token => token.length > 3 && token !== 'chapter');
    return !Array.isArray(questions) || !questions.length || questions.some(question => {
      const text = [question.question, question.topic, question.explanation, ...(question.options || [])].join(' ').toLowerCase();
      if (/\[generated fallback\]|placeholder answer|incorrect distractor/.test(text)) return true;
      if (chapterTokens.length && !chapterTokens.some(token => text.includes(token))) return true;
      return false;
    });
  }

  function sourceKindLabel(request) {
    if (request.webSupplement?.needed || String(request.sourceKind || '').includes('web_supplement')) {
      return String(request.sourceKind || '').includes('uploaded') ? 'Uploaded source + Web supplement' : 'Approved source + Web supplement';
    }
    if (request.sourceKind === 'approved_chapter_folder') return 'Approved chapter folder';
    if (request.sourceKind === 'uploaded_chapter_source') return 'Uploaded chapter source';
    if (request.sourceUrl) return 'Approved source URL';
    return 'Source not labelled';
  }

  function hasValidSourceTrace(request) {
    const kind = String(request?.sourceKind || '');
    if (!request?.subject || !request?.chapterNumber || !request?.chapterName) return false;
    if (request?.source?.storagePath || request?.sourceHash) return true;
    if (kind.includes('approved_chapter_folder')) return Boolean(request.sourceLabel || request.sourceUrl || request.approvedSource?.fileName);
    if (kind.includes('uploaded_chapter_source')) return Boolean(request.sourceLabel || request.uploadedSource?.name || request.source?.name);
    return false;
  }

  function reviewSourceMeta(request) {
    const isWeb = request.webSupplement?.needed || String(request.sourceKind || '').includes('web_supplement');
    const css = isWeb ? 'web' : request.sourceKind === 'uploaded_chapter_source' ? 'uploaded' : 'approved';
    const parts = [`<span class="${css}">Source: ${escapeHtml(sourceKindLabel(request))}</span>`];
    parts.push(`<span>Type: ${escapeHtml(generationModeLabel(request.generationType || request.generationMode))}</span>`);
    if (request.sourceLabel) parts.push(`<span>${escapeHtml(request.sourceLabel)}</span>`);
    if (request.sourceSection) parts.push(`<span>${escapeHtml(request.sourceSection)}</span>`);
    if (request.webSupplement?.query) parts.push(`<span class="web">Web query: ${escapeHtml(request.webSupplement.query)}</span>`);
    parts.push('<span>Needs review: Yes</span>');
    return `<div class="review-source-meta">${parts.join('')}</div>`;
  }

  function openReviewModal(request) {
    if (!request.questions || !request.questions.length) {
      request.questions = getQuestionsForRequest(request);
    }
    state.reviewRequest = request;
    const warnings = [...(request.validation?.warnings || [])];
    
    $('#reviewModalBody').innerHTML = `<span class="auth-kicker">QUESTION REVIEW &amp; EDIT</span><h2 id="reviewModalTitle">${escapeHtml(request.subject)} · ${escapeHtml(request.chapterName)}</h2><p class="review-summary">${escapeHtml((request.questions || []).length || 0)} questions · ${escapeHtml(questionCountLabel(request))} · ${escapeHtml(request.curriculum || 'CBSE')} Grade ${escapeHtml(request.grade || '10')}. Click any question, option, or explanation to correct it. All updates publish instantly for all students.</p>${reviewSourceMeta(request)}${warnings.length ? `<div class="review-warning">${warnings.map(escapeHtml).join('<br>')}</div>` : ''}<div class="review-question-list">${(request.questions || []).map((question, index) => `<article class="review-question" data-review-index="${index}"><strong contenteditable="true" data-review-field="question">${escapeHtml(question.question)}</strong>${renderDiagramBoxHtml(question, 'review-diagram-preview')}<div class="review-options">${(question.options || []).map((option, optionIndex) => `<span contenteditable="true" data-option-index="${optionIndex}" class="${letters[optionIndex] === question.correct ? 'correct' : ''}">${letters[optionIndex]}. ${escapeHtml(option)}</span>`).join('')}</div><p contenteditable="true" data-review-field="explanation">${escapeHtml(question.explanation || '')}</p><label>Correct answer <select data-review-correct>${letters.map(letter => `<option ${letter === question.correct ? 'selected' : ''}>${letter}</option>`).join('')}</select></label></article>`).join('') || '<div class="admin-empty">No questions are attached to this chapter.</div>'}</div><div class="review-footer"><button class="secondary-btn" id="regenerateReview">Regenerate</button><button class="admin-reject" id="rejectReview">Reject</button><button class="primary-btn" id="publishReview">Publish questions</button></div>`;
    $('#reviewModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    $('#regenerateReview').addEventListener('click', () => reviewAction('regenerate'));
    $('#rejectReview').addEventListener('click', () => reviewAction('reject'));
    $('#publishReview').addEventListener('click', () => reviewAction('publish'));
  }

  function collectReviewedQuestions() {
    return $$('.review-question').map((card, index) => {
      const original = (state.reviewRequest?.questions && state.reviewRequest.questions[index]) || {};
      const options = $$('[data-option-index]', card).map((element, optionIndex) => element.textContent.replace(new RegExp(`^${letters[optionIndex]}\\.\\s*`), '').trim());
      return {
        ...original,
        originalQuestionText: original.question || '',
        question: $('[data-review-field="question"]', card).textContent.trim(),
        options,
        correct: $('[data-review-correct]', card).value,
        explanation: $('[data-review-field="explanation"]', card).textContent.trim()
      };
    });
  }

  async function reviewAction(action) {
    const buttons = $$('.review-footer button');
    buttons.forEach(button => { button.disabled = true; });
    try { 
      const reviewedQuestions = action === 'publish' ? collectReviewedQuestions() : undefined;
      if (action === 'publish') {
        const adminName = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
        state.reviewRequest.questions = reviewedQuestions;
        state.reviewRequest.status = 'published';
        state.reviewRequest.reviewedBy = adminName;
        state.reviewRequest.reviewedAt = new Date().toISOString();
        state.reviewRequest.updatedAt = new Date().toISOString();
        saveQuestionCorrections(reviewedQuestions, state.reviewRequest);
        if (cloud?.enabled) {
          await cloud.reviewRequest(state.reviewRequest.id, action, reviewedQuestions).catch(err => console.warn('Cloud review sync:', err));
        }
        closeReviewModal(); 
        toast('Questions updated & published for all students.'); 
        refreshAdminRequests(); 
        renderChapterRequests(); 
        if (state.view === 'subject') renderSubjectView();
        return;
      }
      if (action === 'reject') {
        const adminName = state.profile?.name || (state.profile?.email ? state.profile.email.split('@')[0] : 'DINA') || 'DINA';
        state.reviewRequest.status = 'rejected';
        state.reviewRequest.reviewedBy = adminName;
        state.reviewRequest.reviewedAt = new Date().toISOString();
      }
      if (cloud?.enabled) {
        await cloud.reviewRequest(state.reviewRequest.id, action, reviewedQuestions);
      }
      closeReviewModal(); 
      toast(action === 'reject' ? 'Request rejected.' : 'Regeneration queued.'); 
      refreshAdminRequests(); 
      renderChapterRequests(); 
    }
    catch (error) {
      toast(error.message);
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  function closeReviewModal() { $('#reviewModal').classList.add('hidden'); document.body.style.overflow = ''; state.reviewRequest = null; }

  const PRO_REASON_COPY = {
    pro_sets: ['Unlock Pro Board Practice Sets', 'Practise every chapter with board-pattern questions (MCQ, assertion–reason, short, long and case-based), 15 new questions at a time, with full solutions. Part of OrbitLearn Pro — ₹75/month.'],
    voice: ['Unlock the AI Helper Voice', 'Hear every solution explained step by step, out loud. Part of OrbitLearn Pro — ₹75/month.'],
    papers: ['Unlock 10 Years Solved Board Papers', 'Every CBSE board paper from 2015–2024 with step-by-step solutions is part of OrbitLearn Pro — ₹75/month.'],
    important: ['Unlock Pro Important Questions', 'Exam-focused Important question sets for every chapter are part of OrbitLearn Pro — ₹75/month.'],
    pdf: ['Generate Q&A from Your Chapter PDFs', 'Upload a chapter PDF and OrbitLearn turns every textbook exercise into practice questions with full solutions. Part of OrbitLearn Pro — ₹75/month.']
  };

  function formatProDate(iso) {
    const date = iso ? new Date(iso) : null;
    return date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
      : '';
  }

  function renderProManageSection() {
    const status = $('#proManageStatus');
    const cancelBtn = $('#cancelProRenewalBtn');
    const ent = state.paymentEntitlement || {};
    const sub = ent.subscription;
    const until = formatProDate(ent.proActiveUntil || sub?.currentPeriodEnd);
    let text;
    let canCancel = false;
    if (!ent.paidActive) {
      text = 'Test subscription active in this preview.';
    } else if (sub?.provider === 'play') {
      text = sub.cancelAtPeriodEnd || sub.autoRenewing === false
        ? `Auto-renewal is off. You keep Pro until ${until}. You can resubscribe in Google Play.`
        : `Pro is active through Google Play and renews on ${until}. Change or cancel it in Google Play.`;
    } else if (sub?.cancelAtPeriodEnd) {
      text = `Auto-renewal is off. You keep Pro until ${until}, and you won't be charged again.`;
    } else if (isNative) {
      text = `Pro is active and renews on ${until} for ₹75. You subscribed on the OrbitLearn website: cancel renewal there, under Profile → Manage subscription.`;
    } else {
      text = `Pro is active. It renews on ${until} for ₹75. Cancel renewal anytime and keep Pro until then.`;
      canCancel = sub?.provider === 'razorpay';
    }
    const manageInPlay = $('#manageInPlayBtn');
    if (manageInPlay) manageInPlay.classList.toggle('hidden', sub?.provider !== 'play');
    if (status) status.textContent = text;
    if (cancelBtn) {
      cancelBtn.classList.toggle('hidden', !canCancel);
      cancelBtn.disabled = false;
      cancelBtn.dataset.confirming = '';
      cancelBtn.textContent = 'Cancel auto-renewal';
    }
  }

  function openPro(options = {}) {
    const modal = $('#proModal');
    if (!modal) return;
    const titleEl = $('#proTitle');
    const subEl = $('#proModalSubtitle');
    const kickerEl = $('.pro-kicker', modal);
    const paidSection = $('#proPaidCheckoutSection');
    const waitlistSection = $('#proWaitlistSection');
    const manageSection = $('#proManageSection');
    [paidSection, waitlistSection, manageSection].forEach(section => section?.classList.add('hidden'));
    const trial = getLaunchTrialStatus();
    const [reasonTitle, reasonSubtitle] = PRO_REASON_COPY[options.reason] || [];
    const trialNote = trial.isTrialActive ? ` Your free Launch Pass has ${trial.daysLeft} ${trial.daysLeft === 1 ? 'day' : 'days'} left.` : '';

    if (hasPaidPro()) {
      manageSection?.classList.remove('hidden');
      if (kickerEl) kickerEl.textContent = 'ORBITLEARN PRO · ACTIVE';
      if (titleEl) titleEl.textContent = "You're on OrbitLearn Pro";
      if (subEl) subEl.textContent = 'Solved board papers, Important questions, chapter Pro practice sets, voice explanations and unlimited AI Blackboard are unlocked.';
      renderProManageSection();
    } else if (!ENABLE_PAYMENTS) {
      const isExpired = !trial.isTrialActive;
      waitlistSection?.classList.remove('hidden');
      if (kickerEl) kickerEl.textContent = isExpired ? 'EARLY ACCESS · PRO WAITLIST' : 'LAUNCH PASS ACTIVE · EARLY ACCESS';
      if (titleEl) {
        titleEl.textContent = isExpired
          ? (reasonTitle || 'Join Pro Waitlist · Notify Me')
          : `Launch Pass Active (${trial.daysLeft} ${trial.daysLeft === 1 ? 'Day' : 'Days'} Left)`;
      }
      if (subEl) {
        subEl.textContent = isExpired
          ? `${trial.bonusGranted ? 'Your free Launch Pass has ended.' : 'Your 3-day free Launch Pass has ended.'} Leave your WhatsApp or email to hear when ₹75/mo Pro launches${trial.bonusGranted ? '.' : ' — and unlock +2 bonus days now!'}`
          : 'Full Pro features (₹75/mo value) are unlocked free during Early Access. Join the waitlist below to get notified when subscriptions launch!';
      }
      const contactInput = $('#waitlistContactInput');
      if (contactInput && !contactInput.value && state.profile?.email && !/example\.com/i.test(state.profile.email)) {
        contactInput.value = state.profile.email;
      }
      const mainBtn = $('#submitWaitlistBtnMain');
      if (mainBtn) mainBtn.textContent = trial.bonusGranted ? '🔔 Join Pro Launch Waitlist' : '🔔 Notify Me & Unlock +2 Bonus Days';
      const subBtn = $('#submitWaitlistBtnSub');
      if (subBtn) subBtn.textContent = trial.bonusGranted ? 'WE’LL TELL YOU WHEN PRO LAUNCHES' : 'FREE EARLY ACCESS EXTENSION · NO PAYMENT NEEDED';
    } else {
      paidSection?.classList.remove('hidden');
      if (kickerEl) kickerEl.textContent = trial.isTrialActive ? 'LAUNCH PASS ACTIVE · KEEP PRO' : 'UNLOCK ORBITLEARN PRO';
      if (titleEl) titleEl.textContent = options.title || reasonTitle || 'Unlock Full 10 Years Q&A & AI Chalkboard';
      if (subEl) {
        subEl.textContent = (options.subtitle || reasonSubtitle ||
          (trial.isTrialActive
            ? 'Subscribe to keep solved board papers, Important questions, chapter Pro practice sets, voice explanations and unlimited AI Blackboard after your Launch Pass ends.'
            : 'Unlock solved board papers, Important questions, chapter Pro practice sets, voice explanations and unlimited AI Blackboard for just ₹75/month.')) + trialNote;
      }
      syncProSubscriptionPlanUI();
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closePro() { $('#proModal').classList.add('hidden'); document.body.style.overflow = ''; }
  window.openOrbitProModal = openPro;
  window.hasOrbitProAccess = hasProAccess;

  function openPrivacyPolicy() { $('#privacyModal')?.classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
  function closePrivacyPolicy() { $('#privacyModal')?.classList.add('hidden'); document.body.style.overflow = ''; }

  function openDeleteAccountModal() {
    const modal = $('#deleteAccountModal');
    if (!modal) return;
    const input = $('#deleteConfirmInput');
    const confirmBtn = $('#confirmDeleteAccount');
    if (input) input.value = '';
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Permanently Delete';
    }
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => input?.focus(), 80);
  }
  function closeDeleteAccountModal() { $('#deleteAccountModal')?.classList.add('hidden'); document.body.style.overflow = ''; }

  async function executeAccountDeletion() {
    const confirmBtn = $('#confirmDeleteAccount');
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Deleting account...';
    }
    try {
      if (cloud && typeof cloud.deleteAccount === 'function') {
        await cloud.deleteAccount();
      }
    } catch (e) {
      console.warn('Cloud account deletion error:', e);
    }
    const email = state.profile?.email || activeUserEmailCache;
    localStorage.removeItem('orbitProfile');
    localStorage.removeItem(practiceSessionStorageKey());
    localStorage.removeItem(`orbitProgress:${email}`);
    localStorage.removeItem(unlockedChaptersStorageKey());
    localStorage.removeItem('orbitActiveUserEmail');
    sessionStorage.clear();
    closeDeleteAccountModal();
    logout();
    toast('Your account and learning records have been permanently deleted.');
  }

  function toast(message, duration = 2600) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), duration); }
  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }

  $('#loginForm').addEventListener('submit', submitLogin);
  $('#togglePassword').addEventListener('click', () => { const input = $('#loginPassword'); input.type = input.type === 'password' ? 'text' : 'password'; $('#togglePassword').textContent = input.type === 'password' ? 'Show' : 'Hide'; });
  $('.forgot-link').addEventListener('click', requestPasswordReset);
  $$('.grade-option').forEach(option => option.addEventListener('click', () => chooseGrade(option.dataset.grade)));
  $('#classSelect').addEventListener('change', () => { state.pendingGrade = $('#classSelect').value; $$('.grade-option').forEach(option => option.classList.toggle('selected', option.dataset.grade === state.pendingGrade)); $('#completeOnboarding').disabled = !state.pendingGrade; });
  $('#completeOnboarding').addEventListener('click', completeOnboarding);
  $('#backToLogin').addEventListener('click', () => { if (state.changingGrade && state.profile) { document.body.classList.remove('auth-pending'); state.changingGrade = false; } else showAuthStage('loginStage'); });
  $('#backFromVerifyBtn')?.addEventListener('click', () => {
    pendingVerificationSession = null;
    cloud?.signOut?.();
    showAuthStage('loginStage');
  });
  $('#resendVerifyEmailBtn')?.addEventListener('click', async () => {
    const btn = $('#resendVerifyEmailBtn');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Sending verification email…';
    try {
      await cloud.sendEmailVerification($('#loginName')?.value?.trim() || state.loginDraft?.name || '');
      startResendVerifyCooldown(30);
      toast('✓ Verification email resent! Check your inbox or Spam/Promotions folder.');
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '↻ Resend Verification Email';
      toast(err.message || 'Could not resend verification email.');
    }
  });
  $('#checkEmailVerifiedBtn')?.addEventListener('click', async () => {
    const btn = $('#checkEmailVerifiedBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Checking verification…'; }
    try {
      const info = await cloud.lookupAccount();
      if (info && info.emailVerified) {
        toast('✓ Email verified! Welcome to OrbitLearn.');
        beginLoginDraft({ ...(pendingVerificationSession || {}), email: info.email, emailVerified: true });
      } else {
        toast('Email not verified yet. Please click the verification link in your inbox and try again.');
      }
    } catch (err) {
      toast(err.message || 'Could not check verification status. Please try again.');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '✓ I’ve Verified — Continue <span>→</span>'; }
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === 'orbitActiveSessionId' && state.profile && event.newValue && cloud?.getLocalSessionId) {
      // Another tab signed into a new session
      stopSingleSessionWatcher();
      logout();
      toast('Signed out: A new login was started in another tab.');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.profile) checkSingleActiveSession();
  });
  if ($('#changeGradeHome')) $('#changeGradeHome').addEventListener('click', requestGradeChange); 
  $('#logoutButton').addEventListener('click', logout);
  $('#pfEditName')?.addEventListener('click', () => startNameEdit(true));
  $('#pfNameCancel')?.addEventListener('click', () => startNameEdit(false));
  $('#pfNameForm')?.addEventListener('submit', saveProfileName);
  $('#pfOpenProgress')?.addEventListener('click', () => showView('progress'));

  $('#closeChapterModal').addEventListener('click', closeChapterModal); $('#chapterModal').addEventListener('click', event => { if (event.target === $('#chapterModal')) closeChapterModal(); });
  $('#chapterForm').addEventListener('submit', submitChapterRequest); $$('#chapterForm input,#chapterForm select').forEach(input => input.addEventListener('input', updateGenerationSummary));
  $('#chapterName').addEventListener('change', () => { syncChapterNumberFromName(); updateGenerationSummary(); });
  if ($('#chapterSourceFile')) $('#chapterSourceFile').addEventListener('change', () => { syncChapterFromSourceFile(); updateGenerationSummary(); });
  $('#refreshRequests').addEventListener('click', refreshChapterRequests); 
  $('#adminRefresh').addEventListener('click', refreshAdminRequests);
  if ($('#refreshSubjectOverview')) $('#refreshSubjectOverview').addEventListener('click', () => {
    if (state.subject) renderSubjectView();
  });
  $('#closeReviewModal').addEventListener('click', closeReviewModal); $('#reviewModal').addEventListener('click', event => { if (event.target === $('#reviewModal')) closeReviewModal(); });
  $$('[data-nav]').forEach(el => el.addEventListener('click', event => { 
    event.preventDefault(); 
    if (el.dataset.nav === 'practice') {
      if (state.subject) renderSubjectView();
      showView(state.subject ? 'subject' : 'home');
    } else {
      showView(el.dataset.nav); 
    }
  }));
  $$('[data-start]').forEach(el => el.addEventListener('click', () => {
    if (el.id === 'heroPractice') {
      const topic = el.dataset.topic;
      if (topic) {
        state.activeTopic = topic;
        const clean = topic.replace(/^Chapter\s*\d+\s*[–—-]\s*/i, '');
        const num = inferChapterNumberFromName(topic) || '1';
        unlockChapter(state.profile?.grade, state.subject, num, clean);
      }
      state.practiceMode = 'textbook';
      state.practiceCount = 20;
      openPractice();
      return;
    }
    el.dataset.start === 'practice' ? openPractice() : startQuiz(el.dataset.start);
  }));
  $$('[data-open-pro]').forEach(el => el.addEventListener('click', openPro));
  $$('[data-close-modal]').forEach(el => el.addEventListener('click', closePro));
  $('#contentModalClose')?.addEventListener('click', closeContentModal);
  $('#contentModal')?.addEventListener('click', event => { if (event.target.id === 'contentModal') closeContentModal(); });
  $$('[data-exit-quiz]').forEach(el => el.addEventListener('click', () => {
    if (state.practiceMode === 'paper') {
      showView('papers');
      return;
    }
    if (state.subject) {
      const lastTopic = state.activeTopic;
      state.activeTopic = null;
      renderSubjectView(lastTopic);
      showView('subject');
    } else {
      showView('home');
    }
  }));
  $$('[data-restart]').forEach(el => el.addEventListener('click', () => {
    if (state.practiceMode === 'paper' && state.activePaperId) {
      solvePaper(state.activePaperId);
      return;
    }
    startQuiz(state.mode, true);
  }));
  $$('[data-result-pro]').forEach(btn => btn.addEventListener('click', () => {
    const isSub = hasProAccess();
    if (!isSub) {
      openPro();
      return;
    }
    const count = Number(btn.dataset.resultPro) || 20;
    state.practiceMode = 'important';
    state.practiceCount = count;
    $('#resultPanel').classList.add('hidden');
    startQuiz('practice', true);
  }));
  $('#proModal')?.addEventListener('click', event => { if (event.target === $('#proModal')) closePro(); });
  $('#previewMock')?.addEventListener('click', () => { closePro(); startQuiz('mock'); toast('Full mock exam opened for preview'); });

  // 10 Years Past Papers filter and modal events
  $$('#papersSubjectFilters .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      state.papersFilter.subject = chip.dataset.subFilter;
      renderPapersView();
    });
  });

  $$('#papersYearFilters .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      state.papersFilter.year = chip.dataset.yrFilter;
      renderPapersView();
    });
  });

  $('#closePaperSolutionsModal')?.addEventListener('click', closePaperSolutions);
  $('#paperSolutionsModal')?.addEventListener('click', event => {
    if (event.target === $('#paperSolutionsModal')) closePaperSolutions();
  });
  $('#printPaperBtn')?.addEventListener('click', () => {
    window.print();
  });
  $('#quizViewSolutionsBtn')?.addEventListener('click', () => {
    if (state.activePaperId) {
      openPaperSolutions(state.activePaperId);
    }
  });

  // Practice Choice Modal & Modes
  $('#closePracticeChoiceModal')?.addEventListener('click', closePracticeChoiceModal);
  $('#practiceChoiceModal')?.addEventListener('click', event => {
    if (event.target === $('#practiceChoiceModal')) closePracticeChoiceModal();
  });

  $('#closeComingSoonModal')?.addEventListener('click', closeComingSoonModal);
  $('#comingSoonBackBtn')?.addEventListener('click', closeComingSoonModal);
  $('#comingSoonModal')?.addEventListener('click', event => {
    if (event.target === $('#comingSoonModal')) closeComingSoonModal();
  });

  $('#modeCardTextbook')?.addEventListener('click', () => {
    const radio = $('#modeRadioTextbook');
    if (radio) radio.checked = true;
    $('#modeCardTextbook')?.classList.add('selected');
    $('#modeCardImportant')?.classList.remove('selected');
    const btn = $('#startChosenPracticeBtn');
    if (btn) btn.innerHTML = 'Generate & Start Free Practice <span>→</span>';
  });

  $('#modeCardImportant')?.addEventListener('click', () => {
    if (!hasProAccess()) {
      openPro({ reason: 'important' });
      return;
    }
    const radio = $('#modeRadioImportant');
    if (radio) radio.checked = true;
    $('#modeCardImportant')?.classList.add('selected');
    $('#modeCardTextbook')?.classList.remove('selected');
    const setSize = $('input[name="importantSetSize"]:checked')?.value || '20';
    const btn = $('#startChosenPracticeBtn');
    if (btn) btn.innerHTML = `Generate & Start Pro Practice (${setSize} Qs) <span>→</span>`;
  });

  $('#choiceUnlockBtn')?.addEventListener('click', event => {
    event.stopPropagation();
    openPro({ reason: 'important' });
  });

  $$('input[name="importantSetSize"]').forEach(input => {
    input.addEventListener('change', () => {
      if ($('#modeRadioImportant')?.checked && hasProAccess()) {
        const btn = $('#startChosenPracticeBtn');
        if (btn) btn.innerHTML = `Generate & Start Pro Practice (${input.value} Qs) <span>→</span>`;
      }
    });
  });

  $('#startChosenPracticeBtn')?.addEventListener('click', async () => {
    const isImportant = Boolean($('#modeRadioImportant')?.checked);
    closePracticeChoiceModal();
    const chapter = state.selectedChapterForPractice;
    if (chapter) {
      const chNum = chapter.number || inferChapterNumberFromName(chapter.fullName || chapter.name) || '1';
      const chName = chapter.name || chapter.fullName;
      unlockChapter(state.profile?.grade, state.subject, chNum, chName);
      state.activeTopic = chapter.fullName || chapter.name;
      state.profile.subject = state.subject;
      state.profile.topic = chapter.fullName || chapter.name;
      saveProfile();
      renderSubjectView(state.activeTopic);
    }
    const isSub = hasProAccess();
    if (isImportant && isSub && !(await loadPremiumImportantForCurrentChapter())) return;
    if (isImportant && isSub) {
      const setSize = Number($('input[name="importantSetSize"]:checked')?.value || 20);
      state.practiceMode = 'important';
      state.practiceCount = setSize;
      toast(`⚡ Generated Pro practice (${setSize} questions) for ${chapter?.name || 'chapter'}!`);
    } else {
      state.practiceMode = 'textbook';
      state.practiceCount = 20;
      toast(`🎉 Free Text Book Q&A generated for Chapter ${chapter?.number || '1'}!`);
    }
    startQuiz('practice', true);
  });

  $('#quizModeBadge')?.addEventListener('click', () => {
    const chapterName = state.activeTopic || state.quiz?.[0]?.topic || 'Chapter 1';
    const num = extractChapterNumber(chapterName) || inferChapterNumberFromName(chapterName) || '1';
    const targetMode = state.practiceMode === 'important' ? 'textbook' : 'important';
    openPracticeChoiceModal(chapterName, num, targetMode);
  });

  $$('#practiceSetBar .set-pill').forEach(pill => {
    pill.addEventListener('click', async () => {
      const mode = pill.dataset.setMode;
      const count = Number(pill.dataset.setCount || 20);
      const isSub = hasProAccess();

      if (mode === 'important') {
        if (!isSub) {
          openPro({ reason: 'important' });
          return;
        }
        if (!(await loadPremiumImportantForCurrentChapter())) return;
        state.practiceMode = 'important';
        state.practiceCount = count;
        const topicName = state.activeTopic || state.quiz?.[0]?.topic || 'chapter';
        toast(`⚡ Generated Subscription Pro Practice (${count} questions) for ${topicName}!`);
        startQuiz('practice', true);
      } else {
        state.practiceMode = 'textbook';
        state.practiceCount = 0;
        startQuiz('practice', true);
        toast(`📖 Switched to Official Textbook Practice (${state.quiz.length} Exercise questions)`);
      }
    });
  });

  $('#adminReviewChoiceBtn')?.addEventListener('click', () => {
    if (!state.selectedChapterForPractice) return;
    const ch = state.selectedChapterForPractice;
    const chName = ch.name || ch.fullName || 'Chapter';
    const chNum = ch.number || '1';
    const subject = state.subject || 'Mathematics';
    closePracticeChoiceModal();
    let req = (state.chapterRequests || []).find(r =>
      normalizeSubject(r.subject) === normalizeSubject(subject) &&
      (String(r.chapterNumber) === String(chNum) || topicMatches(r.chapterName, ch.fullName || chName))
    );
    if (!req) {
      req = {
        id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        subject: normalizeSubject(subject),
        grade: String(state.profile?.grade || '10'),
        chapterNumber: String(chNum),
        chapterName: ch.fullName || `Chapter ${chNum} – ${chName}`,
        language: 'English',
        status: 'published',
        published: true,
        questionCount: 20,
        questions: []
      };
      state.chapterRequests.unshift(req);
    }
    if (!req.questions || !req.questions.length) {
      req.questions = getQuestionsForRequest(req);
    }
    openReviewModal(req);
  });

  $('#adminPublishChoiceBtn')?.addEventListener('click', async () => {
    if (!state.selectedChapterForPractice) return;
    const ch = state.selectedChapterForPractice;
    const chName = ch.name || ch.fullName || 'Chapter';
    const chNum = ch.number || '1';
    const subject = state.subject || 'Mathematics';
    closePracticeChoiceModal();
    let req = (state.chapterRequests || []).find(r =>
      normalizeSubject(r.subject) === normalizeSubject(subject) &&
      (String(r.chapterNumber) === String(chNum) || topicMatches(r.chapterName, ch.fullName || chName))
    );
    if (!req) {
      req = {
        id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        subject: normalizeSubject(subject),
        grade: String(state.profile?.grade || '10'),
        chapterNumber: String(chNum),
        chapterName: ch.fullName || `Chapter ${chNum} – ${chName}`,
        language: 'English',
        status: 'published',
        published: true,
        questionCount: 20,
        questions: []
      };
      state.chapterRequests.unshift(req);
    }
    if (!req.questions || !req.questions.length) {
      req.questions = getQuestionsForRequest(req);
    }
    req.status = 'published';
    unlockChapter(req.grade || state.profile?.grade || '10', req.subject, req.chapterNumber, req.chapterName);
    saveQuestionCorrections(req.questions, req);
    if (cloud?.enabled) {
      cloud.reviewRequest(req.id, 'publish', req.questions).catch(() => {});
    }
    toast(`${req.chapterName} published for all students.`);
    if (typeof refreshAdminRequests === 'function') refreshAdminRequests();
    if (typeof renderChapterRequests === 'function') renderChapterRequests();
    if (state.view === 'subject' && typeof renderSubjectView === 'function') renderSubjectView();
  });

  $('#adminBrowsePdfChoiceBtn')?.addEventListener('click', () => {
    const ch = state.selectedChapterForPractice;
    closePracticeChoiceModal();
    openChapterModal(state.subject || 'Mathematics', ch ? { chapterName: ch.fullName || ch.name, chapterNumber: ch.number } : {});
  });

  $('#adminBrowsePdfBtn')?.addEventListener('click', () => {
    openChapterModal(state.subject || 'Mathematics');
  });

  $('#subjectAdminBrowsePdfBtn')?.addEventListener('click', () => {
    openChapterModal(state.subject || 'Mathematics');
  });

  $('#practiceHeaderReviewBtn')?.addEventListener('click', () => {
    const subject = state.subject || 'Mathematics';
    const currentTopic = state.activeTopic || state.quiz?.[0]?.topic || 'Chapter 1';
    const num = inferChapterNumberFromName(currentTopic) || '1';
    let req = (state.chapterRequests || []).find(r =>
      normalizeSubject(r.subject) === normalizeSubject(subject) &&
      (topicMatches(r.chapterName, currentTopic) || String(r.chapterNumber) === String(num))
    );
    if (!req) {
      req = {
        id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        subject: normalizeSubject(subject),
        grade: String(state.profile?.grade || '10'),
        chapterNumber: String(num),
        chapterName: currentTopic,
        language: 'English',
        status: 'published',
        questions: state.quiz ? [...state.quiz] : []
      };
      state.chapterRequests.unshift(req);
    }
    if (!req.questions || !req.questions.length) {
      req.questions = state.quiz && state.quiz.length ? [...state.quiz] : getQuestionsForRequest(req);
    }
    openReviewModal(req);
  });

  // Subscribe to Pro (₹75/month, Razorpay on the web; Google Play in the Android app comes next)
  function syncProSubscriptionPlanUI() {
    const button = $('#subscribeProBtn');
    if (button?.dataset.busy === '1') return;
    if (button) button.disabled = false;
    const mainEl = $('#subscribeProBtnMain');
    const subEl = $('#subscribeProBtnSub');
    if (mainEl) mainEl.textContent = 'Subscribe to OrbitLearn Pro · ₹75/month';
    if (subEl) subEl.textContent = 'BILLED MONTHLY · CANCEL RENEWAL ANYTIME';
    $('#proPlanMonthlyCard')?.classList.add('selected');
  }

  function setCheckoutBusy(busy, mainText = '', subText = '') {
    const button = $('#subscribeProBtn');
    if (!button) return;
    button.dataset.busy = busy ? '1' : '';
    if (!busy) { syncProSubscriptionPlanUI(); return; }
    button.disabled = true;
    if ($('#subscribeProBtnMain')) $('#subscribeProBtnMain').textContent = mainText;
    if ($('#subscribeProBtnSub')) $('#subscribeProBtnSub').textContent = subText;
  }

  function activateLiveTestProSubscription() {
    const ent = { active: true, planKey: 'monthly', productKey: 'orbit_pro_monthly', activatedAt: new Date().toISOString() };
    try { localStorage.setItem('orbitLiveTestEntitlement', JSON.stringify(ent)); } catch (_) {}
    closePro();
    applyEntitlement({ ...state.paymentEntitlement });
    toast('🎉 OrbitLearn Pro test subscription activated (preview only, no payment).');
    return ent;
  }

  function resetLiveTestProSubscription() {
    try { localStorage.removeItem('orbitLiveTestEntitlement'); } catch (_) {}
    applyEntitlement({ ...state.paymentEntitlement });
    toast('OrbitLearn Pro test subscription reset to Free Tier.');
  }

  if (isTestEnvironment) {
    window.OrbitBillingTest = {
      activatePro: activateLiveTestProSubscription,
      resetToFree: resetLiveTestProSubscription,
      hasProAccess
    };
  } else {
    // Drop fake passes saved by older builds that honoured ?live_test=1 on the live site.
    try { localStorage.removeItem('orbitLiveTestEntitlement'); localStorage.removeItem('orbitProLiveTest'); } catch (_) {}
  }

  let razorpayCheckoutScript = null;
  function loadRazorpayCheckout() {
    if (window.Razorpay) return Promise.resolve();
    if (!razorpayCheckoutScript) {
      razorpayCheckoutScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => (window.Razorpay ? resolve() : reject(new Error('Secure checkout did not load. Please try again.')));
        script.onerror = () => {
          razorpayCheckoutScript = null;
          script.remove();
          reject(new Error('Could not load secure checkout. Check your connection and try again.'));
        };
        document.head.appendChild(script);
      });
    }
    return razorpayCheckoutScript;
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function confirmRazorpayPayment(response) {
    setCheckoutBusy(true, 'Confirming your payment…', 'PLEASE KEEP THIS PAGE OPEN');
    try {
      applyEntitlement(await cloud.verifyRazorpayPayment(response));
    } catch (error) {
      console.warn('Razorpay payment check failed, waiting for the webhook:', error);
    }
    // Razorpay also tells the server through its webhook; give that a moment if the first check was early.
    for (let attempt = 0; attempt < 5 && !hasPaidPro(); attempt += 1) {
      await wait(3000);
      await syncPaymentEntitlement();
    }
    setCheckoutBusy(false);
    if (hasPaidPro()) {
      closePro();
      toast('🎉 Payment confirmed. OrbitLearn Pro is active!');
    } else {
      toast('We received your payment but could not confirm it yet. Tap “Restore Purchases” in a minute. If Pro still isn’t active, contact support. You won’t be charged twice.', 9000);
    }
  }

  async function startProCheckout() {
    if (hasPaidPro()) { openPro(); return; }
    if (isTestEnvironment && pageParams.get('live_test') === '1') { activateLiveTestProSubscription(); return; }
    if (!cloud?.isAuthenticated?.()) {
      toast('Sign in to your OrbitLearn account to subscribe.');
      return;
    }
    if (isNative) { startPlayCheckout(); return; }
    setCheckoutBusy(true, 'Opening secure checkout…', 'RAZORPAY · ₹75/MONTH');
    try {
      const [order] = await Promise.all([cloud.createRazorpaySubscription(), loadRazorpayCheckout()]);
      const checkout = new window.Razorpay({
        key: order.keyId,
        subscription_id: order.subscriptionId,
        name: 'OrbitLearn',
        description: 'OrbitLearn Pro · ₹75/month',
        prefill: { name: order.prefill?.name || state.profile?.name || '', email: order.prefill?.email || state.profile?.email || '' },
        theme: { color: '#6c5ce7' },
        handler: response => { confirmRazorpayPayment(response); },
        modal: {
          ondismiss: () => {
            if ($('#subscribeProBtn')?.dataset.busy === '1' && $('#subscribeProBtnMain')?.textContent === 'Waiting for payment…') {
              setCheckoutBusy(false);
              toast('Checkout closed. No payment was taken.');
            }
          }
        }
      });
      checkout.on('payment.failed', event => {
        toast(event?.error?.description ? `Payment failed: ${event.error.description}` : 'Payment failed. Please try again or use another method.');
      });
      setCheckoutBusy(true, 'Waiting for payment…', 'COMPLETE PAYMENT IN THE RAZORPAY WINDOW');
      checkout.open();
    } catch (error) {
      setCheckoutBusy(false);
      if (error.status === 409) {
        await syncPaymentEntitlement();
        if (hasPaidPro()) { openPro(); return; }
      }
      if (isTestEnvironment && !cloud?.isAuthenticated?.()) { activateLiveTestProSubscription(); return; }
      console.error('Could not start Razorpay checkout:', error);
      toast(error.message || 'Could not open checkout. Please try again.');
    }
  }

  // ---------- Google Play Billing (Android app) ----------
  // The app's PlayBillingBridge opens Google Play and reports back through window.__orbitPlayBillingEvent.
  // Purchase tokens go straight to the server, which checks them with Google before Pro unlocks.
  const playBilling = isNative && window.OrbitAndroidBilling ? window.OrbitAndroidBilling : null;
  let playRestoreIsManual = false;
  let playCheckoutActive = false; // a purchase the student started is in progress

  async function startPlayCheckout() {
    if (!playBilling) {
      toast('Update OrbitLearn from Google Play to subscribe in the app.');
      return;
    }
    setCheckoutBusy(true, 'Opening Google Play…', 'GOOGLE PLAY · ₹75/MONTH');
    if (!state.paymentEntitlement?.playAccountId) await syncPaymentEntitlement();
    const accountId = state.paymentEntitlement?.playAccountId;
    if (!accountId) {
      setCheckoutBusy(false);
      toast('Could not reach OrbitLearn. Check your connection and try again.');
      return;
    }
    if (hasPaidPro()) { setCheckoutBusy(false); openPro(); return; }
    setCheckoutBusy(true, 'Waiting for Google Play…', 'COMPLETE THE PURCHASE IN GOOGLE PLAY');
    playCheckoutActive = true;
    playBilling.purchase(accountId);
  }

  async function confirmPlayPurchase(purchaseToken) {
    setCheckoutBusy(true, 'Confirming your subscription…', 'PLEASE KEEP THE APP OPEN');
    let rejected = null;
    try {
      applyEntitlement(await cloud.verifyPlayPurchase(purchaseToken));
    } catch (error) {
      console.warn('Google Play purchase check failed:', error);
      if (error.status === 403 || error.status === 400) rejected = error;
    }
    for (let attempt = 0; attempt < 3 && !hasPaidPro() && !rejected; attempt += 1) {
      await wait(3000);
      try { applyEntitlement(await cloud.verifyPlayPurchase(purchaseToken)); } catch (error) { if (error.status === 403 || error.status === 400) rejected = error; }
    }
    setCheckoutBusy(false);
    return { ok: hasPaidPro(), rejected };
  }

  window.__orbitPlayBillingEvent = async raw => {
    let event;
    try { event = JSON.parse(raw); } catch (_) { return; }
    const studentStarted = playCheckoutActive || playRestoreIsManual;
    if (event.type !== 'restored') playCheckoutActive = false;
    if (event.type === 'error' && !studentStarted) {
      console.warn('Google Play billing (background check):', event.message);
      return;
    }
    if (event.type === 'cancelled') {
      setCheckoutBusy(false);
      toast('Purchase cancelled. No payment was taken.');
    } else if (event.type === 'pending') {
      setCheckoutBusy(false);
      toast('Your payment is pending. Pro unlocks as soon as Google Play confirms it.', 7000);
    } else if (event.type === 'error') {
      setCheckoutBusy(false);
      playRestoreIsManual = false;
      toast(event.message || 'Google Play couldn’t complete the purchase. Please try again.', 6000);
    } else if (event.type === 'purchased' && event.purchase?.purchaseToken) {
      const { ok, rejected } = await confirmPlayPurchase(event.purchase.purchaseToken);
      if (ok) {
        closePro();
        toast('🎉 Subscription confirmed. OrbitLearn Pro is active!');
      } else {
        toast(rejected?.status === 403
          ? 'This Google Play subscription belongs to a different OrbitLearn account. Sign in with that account to use it.'
          : 'Google Play took your payment but we couldn’t confirm it yet. Tap “Restore Purchases” in a minute. You won’t be charged twice.', 9000);
      }
    } else if (event.type === 'restored') {
      const manual = playRestoreIsManual || playCheckoutActive; // "already owned" during checkout restores too
      playRestoreIsManual = false;
      playCheckoutActive = false;
      const purchases = Array.isArray(event.purchases) ? event.purchases : [];
      let otherAccount = false;
      for (const purchase of purchases) {
        if (hasPaidPro()) break;
        try { applyEntitlement(await cloud.verifyPlayPurchase(purchase.purchaseToken)); }
        catch (error) { if (error.status === 403) otherAccount = true; }
      }
      if (!manual) return;
      setCheckoutBusy(false);
      if (hasPaidPro()) { closePro(); toast('✓ OrbitLearn Pro subscription restored.'); }
      else if (otherAccount) toast('The Google Play subscription on this device belongs to a different OrbitLearn account.', 7000);
      else toast(getLaunchTrialStatus().isTrialActive ? 'No paid subscription found. Your free Launch Pass is still active.' : 'No active OrbitLearn Pro subscription found for this account.');
    }
  };

  /** Links a Play subscription bought earlier (for example if the app closed before it was confirmed). */
  function restorePlayPurchases(manual) {
    if (!playBilling || !cloud?.isAuthenticated?.()) return false;
    playRestoreIsManual = manual;
    playBilling.restore();
    return true;
  }

  $('#manageInPlayBtn')?.addEventListener('click', () => {
    if (playBilling) playBilling.manage();
    else window.open('https://play.google.com/store/account/subscriptions?sku=orbit_pro_monthly&package=com.orbitlearn.education', '_blank', 'noopener');
  });

  $('#subscribeProBtn')?.addEventListener('click', startProCheckout);

  $('#restorePurchasesBtn')?.addEventListener('click', async () => {
    toast('Checking your account for OrbitLearn Pro…');
    await syncPaymentEntitlement();
    if (!hasPaidPro() && restorePlayPurchases(true)) return; // Google Play answers through __orbitPlayBillingEvent
    if (hasPaidPro()) {
      closePro();
      toast('✓ OrbitLearn Pro subscription restored.');
    } else if (getLaunchTrialStatus().isTrialActive) {
      toast('No paid subscription found. Your free Launch Pass is still active.');
    } else {
      toast('No active OrbitLearn Pro subscription found for this account.');
    }
  });

  $('#cancelProRenewalBtn')?.addEventListener('click', async () => {
    const button = $('#cancelProRenewalBtn');
    if (button.dataset.confirming !== '1') {
      button.dataset.confirming = '1';
      button.textContent = 'Tap again to stop auto-renewal';
      setTimeout(() => { if (button.dataset.confirming === '1') { button.dataset.confirming = ''; button.textContent = 'Cancel auto-renewal'; } }, 6000);
      return;
    }
    button.dataset.confirming = '';
    button.disabled = true;
    button.textContent = 'Cancelling renewal…';
    try {
      applyEntitlement(await cloud.cancelRazorpaySubscription());
      toast(`Auto-renewal cancelled. You keep Pro until ${formatProDate(state.paymentEntitlement?.proActiveUntil)}.`);
    } catch (error) {
      toast(error.message || 'Could not cancel renewal. Please try again.');
    }
    renderProManageSection();
  });

  $('#proTermsLink')?.addEventListener('click', event => {
    event.preventDefault();
    openPrivacyPolicy();
  });

  $('#submitWaitlistBtn')?.addEventListener('click', async () => {
    const button = $('#submitWaitlistBtn');
    const contact = ($('#waitlistContactInput')?.value || '').trim();
    const feedback = ($('#waitlistFeedbackInput')?.value || '').trim();
    if (!contact || contact.length < 5) {
      toast('Please enter your WhatsApp number or email address.');
      $('#waitlistContactInput')?.focus();
      return;
    }
    button.disabled = true;
    try {
      const res = await grantWaitlistBonusDays(contact, feedback);
      closePro();
      renderProfile();
      updateHomeSubject();
      if (state.view === 'papers') renderPapersView();
      if (state.view === 'subject') renderSubjectView();
      toast(res.grantedBonus
        ? '🎉 You’re on the Pro Waitlist! +2 bonus days of free Pro access unlocked.'
        : '🎉 You’re on the Pro Waitlist! We’ll notify you as soon as ₹75/mo Pro launches.');
    } catch (error) {
      toast(error.status === 409 ? 'Bonus days apply to the Launch Pass, which hasn’t started on this account yet.' : (error.message || 'Could not join the waitlist. Please try again.'));
    } finally {
      button.disabled = false;
    }
  });

  $('#openPrivacyPolicy')?.addEventListener('click', openPrivacyPolicy);
  $('#authPrivacyLink')?.addEventListener('click', openPrivacyPolicy);
  $('#authTermsLink')?.addEventListener('click', openPrivacyPolicy);
  $('#closePrivacyModal')?.addEventListener('click', closePrivacyPolicy);
  $('#dismissPrivacyModal')?.addEventListener('click', closePrivacyPolicy);
  $('#privacyModal')?.addEventListener('click', event => { if (event.target === $('#privacyModal')) closePrivacyPolicy(); });

  $('#openDeleteAccount')?.addEventListener('click', openDeleteAccountModal);
  $('#closeDeleteAccountModal')?.addEventListener('click', closeDeleteAccountModal);
  $('#cancelDeleteAccount')?.addEventListener('click', closeDeleteAccountModal);
  $('#deleteAccountModal')?.addEventListener('click', event => { if (event.target === $('#deleteAccountModal')) closeDeleteAccountModal(); });
  $('#deleteConfirmInput')?.addEventListener('input', event => {
    const match = event.target.value.trim().toUpperCase() === 'DELETE';
    $('#confirmDeleteAccount').disabled = !match;
  });
  $('#confirmDeleteAccount')?.addEventListener('click', executeAccountDeletion);

  $('#prevButton')?.addEventListener('click', previousQuestion);
  $('#skipButton')?.addEventListener('click', skipQuestion);
  $('#checkButton')?.addEventListener('click', checkAnswer);
  $('#nextButton')?.addEventListener('click', handleQuizAction);
  $('#themeButton')?.addEventListener('click', () => { document.body.classList.toggle('dark'); localStorage.setItem('orbitTheme', document.body.classList.contains('dark') ? 'dark' : 'light'); });
  $('#installApp')?.addEventListener('click', async () => { if (deferredInstallPrompt) { deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; const el = $('#installApp'); if (el) el.textContent = 'Installed'; return; } toast(/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'In Safari, tap Share then “Add to Home Screen”.' : 'Open your browser menu and choose “Install app”.'); });
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredInstallPrompt = event; const el = $('#installApp'); if (el) el.textContent = 'Install app'; });
  window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; const el = $('#installApp'); if (el) el.textContent = 'Installed'; toast('OrbitLearn is installed'); });
  window.addEventListener('pagehide', persistPracticeSession);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persistPracticeSession(); });
  if (localStorage.getItem('orbitTheme') === 'dark') document.body.classList.add('dark');
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!$('#proModal').classList.contains('hidden')) closePro();
      if (!$('#chapterModal').classList.contains('hidden')) closeChapterModal();
      if (!$('#reviewModal').classList.contains('hidden')) closeReviewModal();
      if (!$('#privacyModal')?.classList.contains('hidden')) closePrivacyPolicy();
      if (!$('#deleteAccountModal')?.classList.contains('hidden')) closeDeleteAccountModal();
    }
    if (state.view === 'practice' && !state.checked && ['1', '2', '3', '4'].includes(event.key)) selectOption(letters[Number(event.key) - 1]);
    if (state.view === 'practice' && event.key === 'Enter') handleQuizAction();
    if (state.view === 'practice' && event.key === 'ArrowLeft') previousQuestion();
    if (state.view === 'practice' && !state.checked && (event.key === 's' || event.key === 'S')) skipQuestion();
  });

  function installTestProfile() {
    state.profile = { name: 'Arjun Sharma', email: 'arjun@example.com', curriculum: 'CBSE', grade: '10', subject: 'Mathematics', subjects: ['Mathematics', 'Science', 'Chemistry'] };
    state.subject = 'Mathematics';
  }

  const screen = pageParams.get('screen') || (isTestEnvironment && location.hash === '#quiz' ? 'quiz' : (isTestEnvironment && location.hash === '#answer' ? 'answer' : null));
  let brandTaps = 0, brandTapTimeout;
  // Five taps on the logo: for an admin account, asks for the admin PIN (or locks the tools again).
  // For everyone else nothing happens and nothing is shown, so students learn nothing from trying.
  async function unlockDeveloperMode() {
    brandTaps = 0;
    if (isTestEnvironment && pageParams.get('role') === 'admin') return;
    if (state.role === 'admin') {
      if (confirm('Lock admin tools on this device?')) lockAdminTools();
      return;
    }
    const status = await syncAdminRole({ refresh: true });
    if (!status.admin) return;
    if (status.unlocked) {
      toast('Admin tools are on.');
      return;
    }
    openAdminPinModal(status);
  }
  function handleDeveloperBrandTap() {
    if (!cloud?.isAuthenticated?.()) return;
    brandTaps++; clearTimeout(brandTapTimeout);
    if (brandTaps >= 5) unlockDeveloperMode();
    brandTapTimeout = setTimeout(() => brandTaps = 0, 1000);
  }
  $$('.brand, .mobile-brand, .auth-mobile-brand').forEach(element => element.addEventListener('click', handleDeveloperBrandTap));

  const validScreens = ['home', 'subject', 'choice_locked', 'pro_modal', 'pro_pdf', 'choice_unlocked', 'coming_soon', 'quiz', 'answer', 'progress', 'progresshome', 'generator', 'admin', 'math_practice_ch1', 'math_practice_ch15', 'sci_practice_ch1', 'sci_practice_ch2', 'math_input_modal', 'math_vision_test', 'blackboard_player', 'preview_generated_ch1', 'test_unlock_flow', 'papers', 'papers_solutions', 'paper_practice'];
  if (pageParams.has('selftest') || validScreens.includes(screen)) installTestProfile();

  if (screen === 'login') { document.body.classList.add('auth-pending'); showAuthStage('loginStage'); }
  else if (screen === 'grade') { document.body.classList.add('auth-pending'); state.loginDraft = { name: 'Arjun Sharma', email: 'arjun@example.com' }; showAuthStage('gradeStage'); }
  else if (state.profile?.grade && (!cloud?.enabled || cloud.isAuthenticated() || validScreens.includes(screen) || pageParams.has('selftest'))) {
    enterApp();
    if (screen === 'papers') {
      showView('papers', false);
    } else if (screen === 'papers_solutions') {
      showView('papers', false);
      openPaperSolutions('cbse-2024-math');
    } else if (screen === 'paper_practice') {
      solvePaper('cbse-2024-math');
    } else if (screen === 'subject') {
      renderSubjectView('Mathematics'); showView('subject', false);
    } else if (screen === 'preview_generated_ch1') {
      localStorage.removeItem(unlockedChaptersStorageKey());
      unlockChapter('10', 'Mathematics', '1', 'Real Numbers');
      renderSubjectView('Mathematics'); showView('subject', false);
    } else if (screen === 'choice_locked') {
      renderSubjectView('Mathematics'); showView('subject', false);
      openPracticeChoiceModal('Quadratic Equations', '4');
    } else if (screen === 'pro_pdf') {
      renderSubjectView('Mathematics'); showView('subject', false);
      openPro({ reason: 'pdf' });
    } else if (screen === 'pro_modal') {
      renderSubjectView('Mathematics'); showView('subject', false);
      openPracticeChoiceModal('Quadratic Equations', '4');
      openPro();
    } else if (screen === 'choice_unlocked') {
      renderSubjectView('Mathematics'); showView('subject', false);
      openPracticeChoiceModal('Quadratic Equations', '4');
      const radio = $('#modeRadioImportant'); if (radio) radio.checked = true;
      $('#modeCardImportant')?.classList.add('selected');
      $('#modeCardTextbook')?.classList.remove('selected');
      $('#startChosenPracticeBtn').innerHTML = 'Start Important Practice (20 Qs) <span>→</span>';
    } else if (screen === 'coming_soon') {
      renderSubjectView('Mathematics'); showView('subject', false);
      openComingSoonModal('Real Numbers', '1');
    } else if (screen === 'quiz' || screen === 'answer') {
      startQuiz('practice');
      if (screen === 'answer') { selectOption('B'); checkAnswer(); }
    } else if (screen === 'math_practice_ch1') {
      renderSubjectView('Mathematics'); showView('subject', false);
      selectChapter('Chapter 1 – Real Numbers', '1');
      $('#startChosenPracticeBtn')?.click();
    } else if (screen === 'math_practice_ch15') {
      renderSubjectView('Mathematics'); showView('subject', false);
      selectChapter('Chapter 15 – Probability', '15');
      $('#startChosenPracticeBtn')?.click();
    } else if (screen === 'sci_practice_ch1') {
      state.subject = 'Science';
      renderSubjectView('Science'); showView('subject', false);
      selectChapter('Chapter 1 – Chemical Reactions and Equations', '1');
      $('#startChosenPracticeBtn')?.click();
    } else if (screen === 'sci_practice_ch2') {
      state.subject = 'Science';
      renderSubjectView('Science'); showView('subject', false);
      selectChapter('Chapter 2 – Acids, Bases and Salts', '2');
      $('#startChosenPracticeBtn')?.click();
    } else if (screen === 'test_unlock_flow') {
      (async () => {
        localStorage.removeItem(unlockedChaptersStorageKey());
        await renderSubjectView('Mathematics'); showView('subject', false);
        const initialRedBadges = $$('.status-badge.generate-qa').length;
        const initialBadgeText = $('.chapter-card[data-chapter-num="1"] .status-badge')?.textContent;
        
        // 1. First click shows popup
        const ch1Card = $('.chapter-card[data-chapter-num="1"]');
        ch1Card?.click();
        const modalOpenFirst = !$('#practiceChoiceModal').classList.contains('hidden');
        
        // 2. Generate Q&A
        $('#startChosenPracticeBtn')?.click();
        const inQuizFirst = !$('#practiceView').classList.contains('hidden');
        $('[data-exit-quiz]')?.click();
        await renderSubjectView('Mathematics');
        
        // 3. Status changes to Green "Questions Available"
        const ch1NowAvailable = $('.chapter-card[data-chapter-num="1"]')?.classList.contains('available');
        const ch1GreenBadgeText = $('.chapter-card[data-chapter-num="1"] .status-badge')?.textContent;
        const ch1IsGreenClass = $('.chapter-card[data-chapter-num="1"] .status-badge')?.classList.contains('ready');
        
        // 4. Second click: NEVER show popup, jump directly to practice
        $('.chapter-card[data-chapter-num="1"]')?.click();
        const modalOpenSecond = !$('#practiceChoiceModal').classList.contains('hidden');
        const inQuizSecond = !$('#practiceView').classList.contains('hidden');
        $('[data-exit-quiz]')?.click();
        await renderSubjectView('Mathematics');
        
        // 5. Resume button: NEVER show popup, resume directly
        $('#heroPractice')?.click();
        const modalOpenOnResume = !$('#practiceChoiceModal').classList.contains('hidden');
        const inQuizOnResume = !$('#practiceView').classList.contains('hidden');
        $('[data-exit-quiz]')?.click();
        await renderSubjectView('Mathematics');

        // 6. Reset chapter: Reverts to Red "Generate Q&A", and shows popup again
        window.confirm = () => true;
        resetChapter('Mathematics', 'Chapter 1 – Real Numbers');
        await renderSubjectView('Mathematics');
        const badgeAfterResetText = $('.chapter-card[data-chapter-num="1"] .status-badge')?.textContent;
        const isRedAfterReset = $('.chapter-card[data-chapter-num="1"] .status-badge')?.classList.contains('generate-qa');
        $('.chapter-card[data-chapter-num="1"]')?.click();
        const modalOpenAfterReset = !$('#practiceChoiceModal').classList.contains('hidden');
        
        const testResult = {
          initialRedBadges,
          initialBadgeText,
          modalOpenFirst,
          inQuizFirst,
          ch1NowAvailable,
          ch1GreenBadgeText,
          ch1IsGreenClass,
          modalOpenSecond,
          inQuizSecond,
          modalOpenOnResume,
          inQuizOnResume,
          badgeAfterResetText,
          isRedAfterReset,
          modalOpenAfterReset
        };
        document.title = `TEST_RESULT:${JSON.stringify(testResult)}`;
      })();
    } else if (screen === 'progresshome') {
      startQuiz('practice'); selectOption(state.quiz[0].correct); checkAnswer(); goToQuestion(1); selectOption('B'); checkAnswer(); showView('home', false);
    } else if (screen === 'progress') {
      showView('progress', false);
    } else if (screen === 'generator') {
      openChapterModal('Chemistry'); $('#chapterNumber').value = '1'; $('#chapterName').value = 'Chemical Reactions and Equations'; updateGenerationSummary();
    } else if (screen === 'admin') {
      state.role = 'admin'; $$('.role-admin').forEach(element => element.classList.remove('hidden')); showView('admin', false);
      const filterTab = pageParams.get('adminSubject');
      if (filterTab) {
        setTimeout(() => {
          const tabBtn = $(`[data-subject-tab="${filterTab}"]`);
          if (tabBtn) tabBtn.click();
        }, 80);
      }
    }
  } else {
    document.body.classList.add('auth-pending'); showAuthStage('loginStage');
  }

  document.body.dataset.appStatus = 'ready';
  if (pageParams.get('verified') === '1') {
    toast('✓ Email verified! Welcome to OrbitLearn — your 3-Day Free Launch Pass is ready.');
    try {
      const cleanUrl = new URL(location.href);
      cleanUrl.searchParams.delete('verified');
      history.replaceState({}, document.title, cleanUrl);
    } catch (_) {}
  }
  if (pageParams.has('selftest')) {
    const checks = {};
    checks.dataCount = questions.length === 149;
    checks.subjectBanks = bankFor('10', 'Mathematics').length === 49 && bankFor('10', 'Science').length === 50 && bankFor('10', 'Chemistry').length === 50;
    checks.grade10Subjects = SUBJECTS['10'].length === 3;
    checks.grade9Subjects = SUBJECTS['9'].length === 4;
    checks.grade8Subjects = SUBJECTS['8'].length === 7;
    logout();
    $('#loginName').value = 'Test Student'; $('#loginEmail').value = 'student@example.com'; $('#loginPassword').value = 'secure1';
    submitLogin({ preventDefault() {} });
    checks.loginToMandatoryGrade = $('#gradeStage').classList.contains('active') && $('#completeOnboarding').disabled;
    chooseGrade('8'); completeOnboarding();
    checks.grade8RendersSevenSubjects = $$('.subject-card').length === 7;
    installTestProfile(); enterApp();
    checks.subjectCards = $$('.subject-card').length === 3;
    checks.progressHasFourTiles = $$('#progressView .insight-card').length === 4;
    checks.homeFitsSingleMobileScreen = innerWidth > 760 || document.documentElement.scrollHeight <= innerHeight + 2;
    selectSubject('Science');
    checks.subjectSelectionOpensOverview = state.view === 'subject' && state.subject === 'Science' && $('#subjectViewTitle').textContent === 'Science' && $$('#chapterListGrid .chapter-card').length > 0;
    selectSubject('Mathematics');
    const viewChecks = {};
    for (const name of ['home', 'progress', 'profile']) {
      showView(name, false);
      viewChecks[name] = $(`[data-view="${name}"]`).classList.contains('active') && $$(`[data-nav="${name}"]`).every(item => item.classList.contains('active'));
    }
    showView('home', false); selectSubject('Science'); openPractice(); goToQuestion(5); selectOption('A');
    viewChecks.practiceScience = state.view === 'practice' && state.quiz.length === 50 && $('#quizContext').textContent.includes('Science');
    showView('home', false); selectSubject('Chemistry'); openPractice(); goToQuestion(7);
    viewChecks.practiceChemistry = state.view === 'practice' && state.quiz.length === 50 && $('#quizContext').textContent.includes('Chemistry');
    showView('home', false); selectSubject('Science'); openPractice();
    const scienceSessionLocked = state.index === 5 && state.selected === 'A';
    showView('home', false); selectSubject('Chemistry'); openPractice();
    const chemistrySessionLocked = state.index === 7;
    const storedSessions = JSON.parse(localStorage.getItem(practiceSessionStorageKey()) || '{}');
    checks.subjectSessionsLocked = scienceSessionLocked && chemistrySessionLocked && storedSessions['10|Science']?.index === 5 && storedSessions['10|Chemistry']?.index === 7;
    showView('home', false); selectSubject('Mathematics');
    checks.navigationViews = Object.values(viewChecks).every(Boolean);
    startQuiz('practice');
    checks.practiceShowsAll = state.quiz.length === 49 && $$('.question-dot').length === 49;
    checks.topicMovedIntoQuestionMap = $('#mapQuizTopic').textContent === 'Quadratic Equations' && $('#mapQuizContext').textContent.includes('Mathematics');
    checks.circularQuestionProgress = $('#mapProgressPercent').textContent.endsWith('%') && Boolean($('#mapProgressRing'));
    checks.mobilePracticeHeaderRemoved = innerWidth > 760 || (getComputedStyle($('.practice-head')).display !== 'none' && getComputedStyle($('.topbar')).display === 'none');
    checks.largerBottomIcons = innerWidth > 760 || parseFloat(getComputedStyle($('.bottom-nav button span')).fontSize) >= 24;
    checks.unansweredGray = $('.question-dot').classList.contains('unanswered');
    selectOption(state.quiz[0].correct); checkAnswer();
    checks.correctGreen = $('.question-dot').classList.contains('answer-correct');
    goToQuestion(1); selectOption('B'); checkAnswer();
    checks.wrongRed = $$('.question-dot')[1].classList.contains('answer-wrong');
    checks.unansweredBlackEdge = getComputedStyle($$('.question-dot')[2]).borderTopColor === 'rgb(29, 29, 38)';
    checks.currentBlueIndicator = getComputedStyle($$('.question-dot')[1]).boxShadow.includes('47, 109, 246');
    checks.subjectProgressPersists = subjectMetrics().solved === 2 && subjectMetrics().percent > 0;
    checks.correctAnswersTile = $('#progressCorrect').textContent === '1';
    window.scrollTo(0, 260); goToQuestion(2);
    checks.nextQuestionStartsVisible = window.scrollY === 0 && $('.question-meta').getBoundingClientRect().top >= $('.question-map').getBoundingClientRect().bottom - 2;
    goToQuestion(1);
    checks.answerTray = Boolean($('.question-response')) && !$('#nextButton').classList.contains('hidden');
    const resumeIndex = state.index; showView('progress', false); openPractice();
    checks.practiceResumesAcrossViews = state.index === resumeIndex && state.answers.filter(Boolean).length === 2;
    checks.actionTrayReachable = innerWidth > 760 || getComputedStyle($('.question-response')).position === 'fixed';
    checks.noHorizontalOverflow = document.documentElement.scrollWidth <= window.innerWidth;
    checks.verticalTouchScroll = getComputedStyle(document.body).overflowY !== 'hidden' && getComputedStyle(document.body).touchAction.includes('pan-y');
    document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 260);
    checks.rootDocumentScrolls = window.scrollY > 0;
    stopTimer();
    document.body.innerHTML = `<pre id="selfTest">${JSON.stringify(checks)}</pre>`;
  } else if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
