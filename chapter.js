'use strict';

// The chapter keeps the original data, fragment identifiers and progress keys.
// A lesson is identified by its name in the notebook, not by its place in a filtered list.
(() => {
  const { $, update, status, materialLink, read, write, itemKey, escape: esc, animateFeedback, icon } = Notebook;
  const chapter = D.filter(m => m.t === document.body.dataset.topic);
  const levels = ['Beginner','Intermediate','Advanced'];
  const kinds = ['Theory','Technique','Problem'];
  const symbols = {Theory:'bookOpen',Technique:'lightbulb',Problem:'pencilLine'};
  const subtopics = [...new Set(chapter.map(m=>m.st).filter(Boolean))];
  const byId = new Map(chapter.map(m=>[materialLink(m).split('#')[1],m]));
  const idFor = m => materialLink(m).split('#')[1];
  const topicSlug=document.body.dataset.topic.toLowerCase().replaceAll(' ','-');
  const cursorKey = 'notebook-'+topicSlug+'-last';
  const compact = matchMedia('(max-width: 760px)');
  const list = $('lesson-menu'), reader = $('reader'), study = $('library');
  const drawer = $('chapter-drawer'), filters=$('chapter-filters');
  const find = $('fs'), blank=document.querySelector('.no-match');
  const remembered = chapter.find(m=>itemKey(m)===read(cursorKey));
  let current = byId.get(location.hash.slice(1)) || remembered || chapter.find(m=>!status(m).done) || chapter[0];
  let shown = [], preferences={}, focusMode=false;
  const folded = new Set();
  const attempts = new Map();

  const expandIcon = on => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="${on?'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6':'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5'}"/></svg>`;

  // Typeset the chapter's short, authored expressions locally, including exponents
  // and subscripts. Escape each fragment before inserting any markup.
  function math(source) {
    const italic = text => esc(text).replace(/\b([a-zA-Z])\b/g,'<var>$1</var>')
      .replace(/\b(ak|ax|by|xy|mn|dm|dn|mx|ny|ab)\b/g,'<var>$1</var>')
      .replace(/(\d)([akmnpqxyz])\b/g,'$1<var>$2</var>');
    return source.split(/([\^_]\{[^}]+\})/).map((s,i)=>{
      if(!(i%2))return italic(s);
      const tag=s[0]==='^'?'sup':'sub';
      return `<${tag}>${italic(s.slice(2,-1))}</${tag}>`;
    }).join('');
  }
  const rich = source => source.split('~').map((part,i) => i%2 ? `<span class="inline-math">${math(part)}</span>` : esc(part)).join('');
  const p = source=>`<p>${rich(source)}</p>`;
  const title = source=>`<h3>${rich(source)}</h3>`;
  const formula = (source,long=false) => `<div class="equation${long?' long':''}"><div>${source.split('\n').map(math).join('<br>')}</div></div>`;
  const bullets = lines=>'<ul>'+lines.map(x=>'<li>'+rich(x)+'</li>').join('')+'</ul>';
  const check = (prompt, options, right, explanation, hint) => ({prompt,options,right,explanation,hint});

  const notes = {
    'Divisibility rules and basic properties': {
      body:
        p('We write ~a ∣ b~ and say “~a~ divides ~b~” when ~b~ is an integer multiple of ~a~.')+
        formula('a ∣ b   ⟺   b = ak,    k ∈ ℤ')+
        title('Divisibility in action')+
        p('Take 24 dots. Can you split them into equal groups without leaving any behind? Change the group size to see the remainder.')+
        '<div id="dot-demo"></div>'+
        title('Linear combinations')+
        p('If ~d ∣ a~ and ~d ∣ b~, then ~d ∣ (ax + by)~ for any integers ~x~ and ~y~. Write ~a = dm~ and ~b = dn~. Factoring out ~d~ gives ~ax + by = d(mx + ny)~.')+
        title('Prime factors and digit tests')+
        p('Every integer greater than 1 has a unique factorization into primes, up to the order of the factors. This is the Fundamental Theorem of Arithmetic.')+
        bullets(['For 3 or 9, add the digits. The original number is divisible by the chosen divisor exactly when the sum is.','For 11, alternate addition and subtraction. If the result is a multiple of 11, including zero, the original number is too.']),
      check:check('Which number is divisible by both 9 and 11?', ['1,287','1,314','1,375'],0,
        'The digits of 1,287 sum to 18, and 1 − 2 + 8 − 7 = 0. Both tests pass.','Check both the ordinary digit sum and the alternating sum.')
    },
    'Factoring tricks': {
      body:p('Look for a product hiding inside a sum. A difference of squares gives one of the most useful factorizations.')+
        formula('a^{2} − b^{2} = (a − b)(a + b)')+
        title('Completing the product')+
        p('For a term ~xy~ accompanied by ~x~ and ~y~, add 1 to complete the product. This move is sometimes called Simon’s favorite factoring trick.')+
        formula('xy + x + y + 1 = (x + 1)(y + 1)',true)+
        title('A worked example')+
        p('Solve ~xy + x + y = 20~ in positive integers. Adding 1 to both sides gives ~(x + 1)(y + 1) = 21~.')+
        p('Both factors are at least 2, so the ordered factor pairs are ~(3, 7)~ and ~(7, 3)~. Subtract 1 from each coordinate to get ~(x, y) = (2, 6)~ or ~(6, 2)~.'),
      check:check('How many ordered positive integer solutions does ~xy + x + y = 15~ have?', ['2','3','4'],1,
        'The product is 16. The factor pairs (2, 8), (4, 4) and (8, 2) all work.','Add 1 and count ordered pairs of factors greater than 1.')
    },
    'Euclidean algorithm and Bézout’s identity': {
      body:p('When you divide ~a~ by ~b~, subtracting a multiple of ~b~ preserves every common divisor. For positive integers this gives the Euclidean algorithm.')+
        formula('gcd(a, b) = gcd(b, a mod b)',true)+
        title('Follow the remainders')+
        p('To find ~gcd(84, 36)~, repeat division until the remainder is zero.')+
        formula('84 = 2 · 36 + 12\n36 = 3 · 12 + 0')+
        p('The last nonzero remainder is 12. Substituting backward also expresses it as ~12 = 84 − 2 · 36~.')+
        title('Bézout’s identity')+
        p('For integers ~a~ and ~b~ that are not both zero, there exist integers ~x~ and ~y~ with ~gcd(a, b) = ax + by~.')+
        p('For example, a common divisor of consecutive integers divides ~(n + 1) − n = 1~, so ~gcd(n, n + 1) = 1~.'),
      check:check('What is ~gcd(252, 105)~?', ['7','21','42'],1,
        '252 − 2 · 105 = 42, then 105 − 2 · 42 = 21. The next remainder is zero.','Use the remainder of 252 divided by 105, then repeat.')
    },
    'p-adic valuation and Legendre’s formula': {
      body:p('For a prime ~p~ and a nonzero integer ~n~, the valuation ~v_{p}(n)~ counts how many copies of ~p~ appear in the prime factorization of the absolute value of ~n~.')+
        formula('v_{p}(n) = max { e ≥ 0 ∣ p^{e} ∣ n }',true)+
        title('Products and sums')+
        bullets(['For nonzero integers ~a~ and ~b~, we have ~v_{p}(ab) = v_{p}(a) + v_{p}(b)~.',
        'When ~a + b ≠ 0~, the valuation ~v_{p}(a + b)~ is at least ~min(v_{p}(a), v_{p}(b))~. Equality holds whenever the two valuations differ.'])+
        title('Counting factors in a factorial')+
        p('Legendre’s formula counts multiples of ~p~, then additional factors contributed by multiples of ~p^{2}~, ~p^{3}~ and so on.')+
        formula('v_{p}(n!) = ⌊n/p⌋ + ⌊n/p^{2}⌋ + ⌊n/p^{3}⌋ + ⋯',true)+
        p('For example, ~v_{5}(30!) = 6 + 1 = 7~. The number 25 contributes the extra factor of 5.'),
      check:check('How many trailing zeros does ~100!~ have in base 10?', ['20','24','25'],1,
        'Each zero needs a 2 and a 5. There are more factors of 2, so count the factors of 5. There are 20 + 4 = 24.','Count the multiples of 5, then count the multiples of 25 again.')
    },
    'Congruences and modular operations': {
      body:p('Two integers are congruent modulo a positive integer ~n~ when they leave the same remainder upon division by ~n~.')+
        formula('a ≡ b  (mod n)   ⟺   n ∣ (a − b)',true)+
        title('Calculating with remainders')+
        p('You can add, subtract or multiply congruences with the same modulus. Raising both sides to the same positive integer power also works. If ~a ≡ b (mod n)~, then ~a^{k} ≡ b^{k} (mod n)~.')+
        title('Patterns worth knowing')+
        bullets(['Squares modulo 4 are 0 or 1.','Squares modulo 8 are 0, 1 or 4.','Cubes modulo 9 are 0, 1 or 8.'])+
        p('A single missing remainder can rule out every possible integer solution to an equation.'),
      check:check('Which remainder can a sum of two squares never leave modulo 4?', ['1','2','3'],2,
        'Each square leaves 0 or 1. Adding the two remainders gives only 0, 1 or 2.','List the remainders of the squares of 0, 1, 2 and 3.')
    },
    'Finding last digits and small moduli': {
      body:p('The last digit of a positive integer is its remainder modulo 10. For a large power, look for a repeating pattern in the remainders.')+
        title('A four-step cycle')+
        p('For powers of 7, the last digits repeat every four steps.')+
        formula('7^{1} ≡ 7,    7^{2} ≡ 9,    7^{3} ≡ 3,    7^{4} ≡ 1    (mod 10)',true)+
        p('Since ~2026 = 4 · 506 + 2~, the first 506 complete cycles leave a factor congruent to 1. This gives ~7^{2026} ≡ 7^{2} ≡ 9 (mod 10)~.')+
        title('Another route')+
        p('You can also work modulo 2 and modulo 5. The two remainders together determine one residue modulo 10.'),
      check:check('What is the last digit of ~7^{2031}~?', ['1','3','7','9'],1,
        '2031 leaves remainder 3 when divided by 4, so use the third digit of the cycle.','Divide the exponent by the length of the cycle.')
    },
    'Fermat’s little theorem and Euler’s theorem': {
      body:p('If ~p~ is prime and ~p ∤ a~, Fermat’s little theorem gives a shortcut for large powers.')+
        formula('a^{p − 1} ≡ 1   (mod p)')+
        p('Equivalently, ~a^{p} ≡ a (mod p)~ for every integer ~a~, including multiples of ~p~.')+
        title('From primes to composite moduli')+
        p('Euler’s theorem extends this idea. If ~n~ is positive and ~gcd(a, n) = 1~, then')+
        formula('a^{φ(n)} ≡ 1   (mod n)')+
        p('The totient ~φ(n)~ counts integers from 1 through ~n~ that are coprime to ~n~. For example, ~φ(10) = 4~ because 1, 3, 7 and 9 are coprime to 10.'),
      check:check('What is the remainder of ~3^{101}~ when divided by 7?', ['2','4','5','6'],2,
        'Since 101 = 6 · 16 + 5, evaluate 3⁵ modulo 7. The remainder of 243 is 5.','Fermat’s little theorem lets you remove blocks of six factors of 3.')
    },
    'Chinese Remainder Theorem': {
      body:p('Suppose ~m~ and ~n~ are coprime positive integers. Given any integers ~a~ and ~b~, the system')+
        formula('x ≡ a   (mod m)\nx ≡ b   (mod n)')+
        p('has a unique solution modulo ~mn~. Every other solution differs from it by a multiple of ~mn~.')+
        title('Satisfying both congruences')+
        p('Find ~x~ such that ~x ≡ 2 (mod 3)~ and ~x ≡ 3 (mod 5)~. In one period of length 15, the second condition allows 3, 8 and 13. Only 8 leaves remainder 2 upon division by 3.')+
        formula('x ≡ 8   (mod 15)')+
        p('To see uniqueness, take two solutions. Their difference is divisible by both 3 and 5, hence by 15.'),
      check:check('Which is the least positive integer congruent to 1 modulo 4 and 2 modulo 5?', ['7','12','17'],2,
        'The candidates below 20 that leave 2 modulo 5 are 2, 7, 12 and 17. Only 17 leaves 1 modulo 4.','Add 5 repeatedly to 2. Which candidate leaves 1 modulo 4?')
    },
    'Wilson’s theorem and modular inverses': {
      body:p('When ~gcd(a, n) = 1~, there is a unique inverse ~a^{−1}~ modulo ~n~. Multiplying by this inverse gives ~a · a^{−1} ≡ 1 (mod n)~.')+
        title('Wilson’s theorem')+
        p('For each prime ~p~, the product of the nonzero residues satisfies')+
        formula('(p − 1)! ≡ −1   (mod p)')+
        title('Pair each number with its inverse')+
        p('For an odd prime, the only self-inverse residues are 1 and ~p − 1~. Indeed, ~x^{2} ≡ 1 (mod p)~ implies ~p ∣ (x − 1)(x + 1)~, so ~x ≡ 1~ or ~x ≡ −1~ modulo ~p~.')+
        p('Every other nonzero residue pairs with a distinct inverse. Each pair contributes 1, leaving ~1 · (p − 1) ≡ −1 (mod p)~. For ~p = 2~, the result follows directly from ~1! ≡ −1 (mod 2)~.'),
      check:check('What is the multiplicative inverse of 5 modulo 13?', ['3','5','8','11'],2,
        '5 · 8 = 40 = 3 · 13 + 1. The product leaves remainder 1.','Look for an option whose product with 5 is one more than a multiple of 13.')
    },
    'Orders modulo n': {
      body:p('If ~gcd(a, n) = 1~ and ~n > 1~, the multiplicative order ~ord_{n}(a)~ is the smallest positive integer ~k~ such that ~a^{k} ≡ 1 (mod n)~.')+
        formula('a^{m} ≡ 1   (mod n)    ⟺    ord_{n}(a) ∣ m',true)+
        p('For any positive ~m~, divide ~m~ by the order. Only the remainder affects the power modulo ~n~, and a smaller positive remainder cannot give 1. By Euler’s theorem, the order therefore divides ~φ(n)~.')+
        title('Reducing an exponent')+
        p('Modulo 7, the first three powers of 2 are congruent to 2, 4 and 1. The order is 3. Since ~100 = 3 · 33 + 1~, we can reduce the calculation to one factor.')+
        formula('2^{100} ≡ 2^{99 + 1} ≡ 2    (mod 7)'),
      check:check('What is the order of 3 modulo 13?', ['2','3','6','12'],1,
        'The residues of 3, 9 and 27 are 3, 9 and 1. The first return to 1 is at exponent 3.','Compute successive powers of 3 until the first remainder of 1.')
    }
  };

  // IDs follow the original library so editorial title changes keep the lesson.
  const extraNotes={};
  function lesson(id,lead,rule,heading,example,prompt,options,correct,why,hint){
    const interactive=[18,36,54,63].includes(id);
    extraNotes[id]={
      body:p(lead)+formula(rule,rule.length>27)+title(heading)+
        example.split('|').map((line,i)=>p(line)+(i===0&&interactive?'<div id="explore"></div>':'')).join(''),
      check:check(prompt,options,correct,why,hint)
    };
  }
  lesson(18,'A square with side ~a + b~ can be split into two squares and two equal rectangles. Their areas give the identity',
    '(a + b)² = a² + 2ab + b²','Where the middle term comes from',
    'Change the cut in the square. Each rectangle has area ~ab~, so the two together contribute ~2ab~.|For subtraction, replace ~b~ by ~−b~. This gives ~(a − b)² = a² − 2ab + b²~. Multiplying the two different factors gives ~a² − b² = (a − b)(a + b)~.|For cubes, use ~a³ ± b³ = (a ± b)(a² ∓ ab + b²)~. For three terms, ~(a + b + c)² = a² + b² + c² + 2(ab + bc + ca)~.|Sophie Germain’s identity follows by subtracting ~(2ab)²~ from ~(a² + 2b²)²~. This factors ~a⁴ + 4b⁴~ into ~(a² + 2b² − 2ab)(a² + 2b² + 2ab)~.',
    'What is the coefficient of ~x~ in ~(x + 5)²~?',['5','10','25'],1,'Each of the two rectangles contributes 5x.','Count both rectangles.');
  lesson(19,'To expose the minimum of a quadratic, turn the variable terms into a square.',
    'x² + bx = (x + b/2)² − b²/4','Finding the lowest value',
    'Write ~x² − 6x + 10 = (x − 3)² + 1~. The square cannot be negative. It vanishes at ~x = 3~, so the minimum is 1. The same rewrite helps solve quadratic equations.',
    'What is the minimum of ~x² + 8x + 19~?',['3','4','19'],0,'The expression is (x + 4)² + 3.','Take half the coefficient of x, then square it.');
  lesson(21,'If ~r~ and ~s~ are the roots of ~x² + px + q = 0~, compare coefficients with ~(x − r)(x − s)~.',
    'r + s = −p,    rs = q','Working without solving',
    'Suppose ~r + s = 5~ and ~rs = 3~. Then ~r² + s² = (r + s)² − 2rs = 19~.|Similarly, ~r³ + s³ = (r + s)³ − 3rs(r + s) = 125 − 45 = 80~.',
    'For ~x² − 7x + 10 = 0~, find ~r² + s²~.',['39','29','49'],1,'The sum is 7 and the product is 10, so 49 − 20 = 29.','Subtract twice the product from the square of the sum.');
  lesson(22,'A useful substitution captures a repeated expression. For nonzero ~x~, let ~u = x + 1/x~.',
    'x² + 1/x² = u² − 2','A substitution for triangle sides',
    'Ravi’s substitution writes the sides of a triangle as ~a = y + z~, ~b = z + x~ and ~c = x + y~. The triangle inequalities guarantee that ~x~, ~y~ and ~z~ are positive. For instance, ~2x = b + c − a~.',
    'If ~x + 1/x = 4~, find ~x² + 1/x²~.',['8','16','14'],2,'Squaring 4 gives 16, including a cross term of 2.','Expand the square of the given expression.');
  lesson(24,'To telescope a sum, express each term as the difference of two consecutive values.',
    '1/(k(k + 1)) = 1/k − 1/(k + 1)','Watch the middle terms cancel',
    'Sum from ~k = 1~ through ~n~. The first terms are ~(1 − 1/2) + (1/2 − 1/3)~. Each negative fraction cancels the next positive one, leaving ~1 − 1/(n + 1)~.|Products can telescope too. Multiplying ~k/(k + 1)~ over the same range leaves ~1/(n + 1)~.',
    'What is the sum of ~1/(k(k + 1))~ for ~k = 1~ through ~9~?',['8/9','9/10','1'],1,'Only 1 and −1/10 survive.','Write out the final negative term.');
  lesson(27,'For nonnegative numbers, the arithmetic mean is at least the geometric mean. For two numbers this says',
    '(a + b)/2 ≥ √(ab)','When equality holds',
    'For ~n~ terms, ~(a₁ + … + aₙ)/n ≥ (a₁⋯aₙ)^{1/n}~. Equality holds exactly when all the terms are equal.|Use ~a²~ and ~b²~ to get ~a² + b² ≥ 2ab~. Using ~a~ and ~1/a~ with ~a > 0~ gives ~a + 1/a ≥ 2~.',
    'If ~a > 0~, when does ~a + 1/a = 2~?',['a = 1','a = 2','a = 1/2'],0,'Equality requires a = 1/a. The positive solution is 1.','Set the two terms equal.');
  lesson(28,'For ~x > 0~, split ~16/x~ into two equal terms. Now the product of the three terms is always 64.',
    'x² + 8/x + 8/x ≥ 3∛64 = 12','Checking the equality case',
    'Equality requires ~x² = 8/x~, so ~x³ = 8~ and ~x = 2~. At this value the expression really is 12.',
    'Which ~x > 0~ minimizes ~x² + 54/x~?',['2','3','6'],1,'The three terms x², 27/x and 27/x are equal at x = 3.','Split 54/x in half.');
  lesson(30,'The squared dot product of two real vectors cannot exceed the product of their squared lengths.',
    '(a₁b₁ + … + aₙbₙ)² ≤ (a₁² + … + aₙ²)(b₁² + … + bₙ²)','An upper bound',
    'Apply the inequality to ~(3, 4)~ and ~(x, y)~ with ~x² + y² = 1~. It gives ~(3x + 4y)² ≤ 25~.|Equality holds when the vectors are linearly dependent, including when either is zero. Here ~(3/5, 4/5)~ attains the maximum 5.',
    'For ~x² + y² = 1~, how large can ~5x + 12y~ be?',['12','17','13'],2,'The length of (5, 12) is 13. Take (x, y) = (5/13, 12/13).','Find the length of the coefficient vector.');
  lesson(31,'For real numerators and positive denominators, the Engel form of Cauchy–Schwarz combines fractions into one bound.',
    'a₁²/x₁ + … + aₙ²/xₙ ≥ (a₁ + … + aₙ)²/(x₁ + … + xₙ)','Swapping denominators',
    'For ~x, y > 0~, take the numerators ~x²~ and ~y²~ with denominators ~y~ and ~x~. The bound becomes ~(x + y)²/(y + x) = x + y~.',
    'What lower bound does this give for ~a²/2 + b²/3~ if ~a + b = 10~?',['20','25','50'],0,'The bound is 100 divided by 5.','Add the denominators.');

  lesson(36,'There are ~n!~ orders of ~n~ distinct objects. If only the selection of ~k~ objects matters, divide out the orderings within both groups.',
    'C(n, k) = n! / (k!(n − k)!)','Choosing from a row',
    'Select dots to form a group of three. Choosing the same three in another order still gives the same group.|For stars and bars, represent ~n~ identical objects by stars and separate them into ~k~ boxes with ~k − 1~ bars. Adjacent bars allow empty boxes. Choosing the bar positions gives ~C(n + k − 1, k − 1)~ nonnegative integer solutions to ~x₁ + … + x_{k} = n~.',
    'How many ways can 4 identical stars go into 3 labeled boxes if boxes may be empty?',['12','15','24'],1,'Choose two positions among six for the bars, giving 15.','Use 4 stars and 2 dividers.');
  lesson(37,'To select a group of size ~k~, separate the choices according to whether one particular person is included.',
    'C(n, k) = C(n − 1, k − 1) + C(n − 1, k)','Counting subsets',
    'Adding all entries in row ~n~ of Pascal’s triangle gives ~2ⁿ~, since every element can be in or out.|For ~n ≥ 1~, toggling one fixed element pairs each even-sized subset with an odd-sized one. The alternating sum of the row is zero.',
    'How many subsets of a 5-element set have even size?',['10','16','32'],1,'Exactly half of the 32 subsets have even size.','Toggle the first element to pair the two types.');
  lesson(38,'If several cases overlap, it can be easier to count everything outside them.',
    'Wanted = Total − Excluded','Four-digit numbers containing 7',
    'There are ~9 · 10³ = 9000~ four-digit numbers. Without 7, the first digit has 8 choices and each remaining digit has 9. Subtract ~8 · 9³ = 5832~ from 9000 to get 3168.',
    'How many two-digit numbers contain a 7?',['18','19','20'],0,'There are 90 two-digit numbers, and 8 × 9 = 72 avoid 7.','The first digit cannot be zero.');
  lesson(40,'When adding set sizes, subtract intersections to correct double counting.',
    '∣A ∪ B∣ = ∣A∣ + ∣B∣ − ∣A ∩ B∣','Counting multiples',
    'Among 1 through 100, there are 50 multiples of 2 and 33 multiples of 3. The 16 multiples of 6 appear twice, leaving ~50 + 33 − 16 = 67~.|For three sets, add their sizes, subtract each of the three pairwise intersections, then add the triple intersection once.',
    'How many integers from 1 to 30 are multiples of 3 or 5?',['14','16','12'],0,'There are 10 + 6 − 2 = 14. Both 15 and 30 were counted twice.','Subtract multiples of 15 once.');
  lesson(42,'Count the same collection in two ways. At a gathering, each handshake has two participants.',
    'Sum of handshake counts = 2 × handshakes','An even number of odd counts',
    'Count pairs consisting of a handshake and one of its participants. Adding individual totals counts each handshake twice. The resulting sum is even, so an even number of people must have odd totals.',
    'The handshake counts are 3, 2, 2, 1. How many handshakes occurred?',['3','4','8'],1,'The sum is 8 and each handshake contributes twice.','How often does each handshake appear?');
  lesson(43,'A bijection pairs every object in one set with exactly one object in another, with an inverse that recovers the original.',
    'Positive compositions of n into k parts = C(n − 1, k − 1)','Placing dividers',
    'Line up ~n~ dots. Place one divider in each of ~k − 1~ distinct gaps among the ~n − 1~ gaps. Reading the group sizes gives an ordered list of positive parts. Their partial sums recover the divider positions.',
    'How many ordered triples of positive integers sum to 7?',['15','21','28'],0,'Choose two of the six gaps. There are 15 pairs.','There are six gaps between seven dots.');
  lesson(45,'In a simple graph, edges connect distinct vertices and no pair has more than one edge. The degree of a vertex counts its incident edges.',
    'Σ deg(v) = 2∣E∣','The handshaking lemma',
    'Every edge in ~E~ contributes 1 at each endpoint. The sum of degrees over all vertices in ~V~ is therefore even. It follows that the number of vertices of odd degree is even.',
    'What is the degree sum of a graph with 11 edges?',['11','22','44'],1,'Each of the 11 edges contributes two endpoints.','Count both endpoints.');
  lesson(46,'A graph is connected when every pair of vertices is joined by a path. A tree is a connected graph with no cycles.',
    'Edges in a tree = n − 1','Building a tree',
    'Start with one vertex. Each new vertex needs just one edge to join the growing tree. Every connected graph contains a spanning tree, so it has at least ~n − 1~ edges.|In a tree with at least two vertices, the two ends of a longest simple path are leaves. Any extra neighbor would extend the path or form a cycle.',
    'How many edges does a tree with 12 vertices have?',['10','11','12'],1,'Starting from one vertex takes 11 additions.','A tree has one fewer edge than vertices.');
  lesson(47,'Represent people, cities or states by vertices. Use edges for friendships, roads or allowed moves.',
    '9 × 3 = 27','Can everyone have three friends?',
    'Suppose nine people each have exactly three friends in the group. Friendship is mutual, so the degree sum must be even. The proposed total of 27 is odd, which rules out this configuration.',
    'Which group could have exactly three friends per person?',['5 people','7 people','4 people'],2,'Four people can all be friends with one another. The other totals are odd.','Multiply each group size by three.');
  lesson(49,'An Eulerian trail uses every edge once. A circuit also returns to its starting point. For a connected undirected graph, count the odd degrees.',
    'Circuit → 0 odd vertices\nOpen trail → 2 odd vertices','Pairing entrances and exits',
    'Each time the trail enters an internal vertex it also leaves. Only two distinct endpoints can have an unpaired edge. Conversely, these degree conditions suffice in a connected graph.',
    'A connected graph has four odd-degree vertices. Can one trail cover every edge exactly once?',['Yes','No'],1,'One trail has at most two endpoints.','Pair each arrival with a departure.');
  lesson(52,'A graph is bipartite if its vertices can be split into two classes with every edge crossing between them. This is possible exactly when there is no odd cycle.',
    '∣E∣ ≤ ⌊n²/4⌋','Mantel’s theorem',
    'The bound holds for every triangle-free simple graph on ~n~ vertices. Split the vertices as evenly as possible and draw every edge across the split to attain it.|The complete bipartite graph has parts of sizes ~⌊n/2⌋~ and ~⌈n/2⌉~. Their product gives the bound.',
    'What is the largest number of edges in a triangle-free graph on 9 vertices?',['18','20','21'],1,'Split 9 into 4 and 5. Their product is 20.','Use the two closest integers that sum to 9.');

  lesson(54,'The three interior angles of a triangle add to 180°. Extending one side creates an exterior angle equal to the sum of the two remote interior angles.',
    '∠A + ∠B + ∠C = 180°','Angles on the same arc',
    'Move the slider to change arc AB. The angle at the center is twice the angle at C because both intercept the same arc.|Inscribed angles subtending the same arc are equal. Opposite angles of a cyclic quadrilateral intercept arcs that add to 360°, so their sum is 180°.',
    'One angle of a cyclic quadrilateral is 112°. What is its opposite angle?',['56°','68°','112°'],1,'Subtract 112° from 180° to get 68°.','Opposite angles are supplementary.');
  lesson(55,'Let ~M~ and ~N~ be the midpoints of ~AB~ and ~AC~. The midpoint segment is parallel to ~BC~ and half as long.',
    'MN = BC/2','Scaling a triangle',
    'Triangles with the same corresponding angles are similar. A length ratio of ~k~ gives an area ratio of ~k²~ because both base and height scale.|If ~BC = 10~, then ~MN = 5~. Triangle ~AMN~ has one quarter of the area of ~ABC~.',
    'A triangle has area 36. What area is cut off at a vertex by the corresponding midline?',['9','12','18'],0,'Both base and height are halved, giving 36/4 = 9.','Square the length ratio.');
  lesson(57,'A line through a fixed point P meets a circle at X and Y. The product of distances PX and PY stays constant as the line turns through different secant positions.',
    'PA · PB = PC · PD','Intersecting chords',
    'For chords AB and CD crossing at P, suppose PA = 3, PB = 8 and PC = 4. The product is 24 on either line, so PD = 6.',
    'If PA = 5, PB = 6 and PC = 3, what is PD?',['8','10','15'],1,'Divide the common product 30 by 3.','Multiply the two known lengths on the same chord.');
  lesson(60,'In a cyclic quadrilateral ABCD, the product of the diagonals is the sum of the two products of opposite sides.',
    'AC · BD = AB · CD + BC · AD','Checking a square',
    'For a unit square, each diagonal measures √2. Their product is 2 and the two pairs of opposite sides give ~1 · 1 + 1 · 1 = 2~.|For a rectangle of sides ~a~ and ~b~, the same identity recovers the Pythagorean theorem.',
    'In a rectangle with sides 3 and 4, what is the product of the diagonals?',['7','12','25'],2,'The two side products are 9 and 16.','Add the squares of the side lengths.');
  lesson(61,'In triangle ABC, place D, E and F inside sides BC, CA and AB respectively. The lines AD, BE and CF meet at one point exactly when',
    '(AF/FB) · (BD/DC) · (CE/EA) = 1','Three medians',
    'At the midpoints every ratio is 1. Their product proves that all three medians meet.|For the angle bisectors the ratios become ~AC/BC~, ~AB/AC~ and ~BC/AB~ by the angle bisector theorem. The factors cancel.',
    'Two ratios in Ceva’s product are 2 and 3. Which third ratio gives concurrence?',['1/6','1/5','6'],0,'The product 2 × 3 × 1/6 equals 1.','Take the reciprocal of the product of the first two ratios.');
  lesson(63,'A direct proof starts with the hypothesis P and derives the conclusion Q. A proof by contrapositive starts by denying Q.',
    '(P ⇒ Q)  ⟺  (¬Q ⇒ ¬P)','Testing an implication',
    'Switch the truth values of P and Q. The original statement and its contrapositive always agree. Try to make the converse disagree with them.|For a contradiction, assume the claim is false and derive something impossible. A single counterexample disproves a universal claim.|For a claim indexed by positive integers, induction proves a starting case and a rule for moving to the next one.',
    'What is the contrapositive of “If n² is even, then n is even”?',['n odd ⇒ n² odd','n even ⇒ n² even','n² odd ⇒ n odd'],0,'Negate both parts and reverse the direction.','Start from the negation of “n is even”.');
  lesson(64,'To prove a statement for every positive integer, check the first case. Then assume the statement at n and prove it at n + 1.',
    '1 + 2 + ⋯ + n = n(n + 1)/2','Adding one more term',
    'The base case reads ~1 = 1~. If the formula holds at ~n~, add ~n + 1~ to both sides. Factoring gives ~n(n + 1)/2 + (n + 1) = (n + 1)(n + 2)/2~, exactly the next case.',
    'The sum through 10 is 55. Which term gives the sum through 11?',['10','11','12'],1,'Add 11 to obtain 66.','Which number comes right after 10?');
  lesson(65,'In strong induction, the step for n can use every earlier case from the starting value onward. This is equivalent to well-ordering of the positive integers.',
    'P(2), …, P(n − 1) ⇒ P(n)','Every integer above 1 factors into primes',
    'The base case 2 is prime. For larger ~n~, a prime needs no further work. Otherwise write ~n = ab~ with both factors between 2 and ~n − 1~. Apply the earlier cases to both factors and combine their factorizations.|Equivalently, a nonempty set of counterexamples would have a least member. Its smaller factors rule it out.',
    'Which earlier cases directly prove the factorization of 35 using 35 = 5 × 7?',['34 only','5 and 7','7 and 28'],1,'Both factors are smaller than 35 and greater than 1.','Use the two factors separately.');
  lesson(66,'Choose a smallest supposed solution. If the same rules produce a still smaller one, the original choice was impossible.',
    'x² + y² = 3z²','Descending through multiples of three',
    'Suppose a positive integer solution exists and take one with least ~z~. Squares modulo 3 are 0 or 1, so both ~x~ and ~y~ are divisible by 3.|Then ~3z²~ is divisible by 9, so 3 divides ~z~ too. Dividing all three variables by 3 gives another positive solution with a smaller last coordinate.',
    'Why does the descent have to stop?',['All squares are even','Positive integers have a least element in every nonempty subset'],1,'A strictly decreasing sequence of positive integers cannot continue forever.','Think about the smallest possible positive value.');
  lesson(67,'A stronger inductive claim can leave exactly enough room to add the next term. To bound the sum below 2, prove',
    '1 + 1/2² + ⋯ + 1/n² ≤ 2 − 1/n','Measuring the remaining gap',
    'At ~n = 1~ both sides equal 1. To advance the bound we gain ~1/n − 1/(n + 1) = 1/(n(n + 1))~.|That gain covers the next term ~1/(n + 1)²~. The stronger bound follows, and it is strictly below 2.',
    'How much does the upper bound grow from n = 3 to n = 4?',['1/16','1/12','1/4'],1,'Subtracting 1/4 from 1/3 gives 1/12.','Compare 2 − 1/3 with 2 − 1/4.');

  function explore(id){
    const box=$('explore');
    function slider(label,min,max,step,value,draw){
      box.innerHTML=`<label for="demo-range">${label}</label>
        <input type="range" id="demo-range" min="${min}" max="${max}" step="${step}" value="${value}">
        <svg viewBox="0 0 320 210" aria-hidden="true"></svg><output for="demo-range"></output>`;
      const range=$('demo-range');
      range.oninput=()=>{
        const [picture,description]=draw(+range.value);
        box.querySelector('svg').innerHTML=picture;
        box.querySelector('output').textContent=description;
      };
      range.oninput();
    }
    if(id===18){
      slider('Length of a (total side length 10)',2,8,1,6,a=>{
        const b=10-a;
        let shapes='';
        for(const x of [0,a])for(const y of [0,a]){
          const w=x?b:a,h=y?b:a;
          shapes+=`<rect x="${70+x*18}" y="${15+y*18}" width="${18*w}" height="${18*h}" fill="currentColor" fill-opacity="${x===y?.17:.045}" stroke="currentColor"/>
            <text x="${70+18*x+9*w}" y="${20+18*y+9*h}">${x===y?(x?'b²':'a²'):'ab'}</text>`;
        }
        return [shapes,`a = ${a}, b = ${b}   ·   ${a*a} + 2 × ${a*b} + ${b*b} = 100`];
      });
    }else if(id===54){
      slider('Central angle AOB in degrees',30,160,5,100,angle=>{
        const point=(degrees,r=82)=>[160+r*Math.sin(degrees*Math.PI/180),105-r*Math.cos(degrees*Math.PI/180)].join(',');
        const a=point(-angle/2),b=point(angle/2),c=point(180);
        const label=(letter,degrees)=>`<text transform="translate(${point(degrees,97)})" y="5">${letter}</text>`;
        return [`<circle cx="160" cy="105" r="82" fill="none" stroke="currentColor"/>
          <path d="M${a} L160 105 L${b}" stroke="currentColor" stroke-width="1.6" fill="none" stroke-dasharray="5 3"/>
          <path d="M${a} A82 82 0 0 1 ${b}" fill="none" stroke="currentColor" stroke-width="4"/>
          <path d="M${a} L${c} L${b}" stroke="currentColor" stroke-width="1.6" fill="none"/>
          <circle cx="160" cy="105" r="3" fill="currentColor"/><text x="160" y="124">O</text>
          ${label('A',-angle/2)}${label('B',angle/2)}${label('C',180)}`,
          `∠AOB = ${angle}°   ·   ∠ACB = ${angle/2}°`];
      });
    }else if(id===36){
      const seen=new Set();
      box.innerHTML='<div class="pick-set">'+Array.from('ABCDEF',v=>`<button type="button" aria-pressed="false">${v}</button>`).join('')+'</div><output></output><button type="button" class="pick-clear">Clear selection</button>';
      const buttons=[...box.querySelectorAll('.pick-set button')];
      function count(){
        const chosen=buttons.filter(b=>b.ariaPressed==='true').map(b=>b.textContent).join('');
        const known=seen.has(chosen);
        if(chosen.length===3)seen.add(chosen);
        for(const b of buttons)b.disabled=chosen.length===3&&b.ariaPressed!=='true';
        box.querySelector('output').textContent=(chosen.length===3?chosen+(known?' already counted':' counted'):'Choose '+(3-chosen.length)+' more')+' · '+seen.size+' of 20 groups found';
      }
      for(const b of buttons)b.onclick=()=>{b.ariaPressed=String(b.ariaPressed!=='true');count()};
      box.querySelector('.pick-clear').onclick=()=>{buttons.forEach(b=>b.ariaPressed='false');count()};
      count();
    }else{
      box.innerHTML='<div class="pick-set"><button type="button"></button><button type="button"></button></div><output></output>';
      const values=[true,false];
      function render(){
        box.querySelectorAll('button').forEach((b,i)=>{
          b.ariaPressed=String(values[i]);
          b.textContent=(i?'Q':'P')+' is '+values[i];
          b.onclick=()=>{values[i]=!values[i];render()};
        });
        const [p,q]=values;
        box.querySelector('output').textContent=`P ⇒ Q is ${!p||q}   ·   ¬Q ⇒ ¬P is ${q||!p}   ·   Q ⇒ P is ${!q||p}`;
      }
      render();
    }
  }

  function noteFor(item){
    const original=Catalog.original(item);
    if(!original || item.k!==original.k || item.q!==original.q || item.h || item.s)return;
    if(Object.hasOwn(notes,original.n))return notes[original.n];
    return extraNotes[item.id];
  }

  // Problem text stays connected to the same library entries as daily practice.
  function notation(text) {
    return esc(text)
      .replace(/_\{([^{}]+)\}|_([a-z])/g,(_,group,single)=>'<sub>'+(group||single)+'</sub>')
      .replace(/\^\(([^()]+)\)/g,'<sup>$1</sup>')
      .replace(/\^([a-zA-Z])/g,'<sup>$1</sup>')
      .replace(/\b([bcdegkmnpqxyzNP]|a(?! [a-zA-Z]))\b/g,'<var>$1</var>')
      .replace(/\b(nb|ma)\b/g,'<var>$1</var>')
      .replace(/\s\|\s/g,' ∣ ')
      .replace(/(\d)([abkmnpz])\b/g,'$1<var>$2</var>');
  }
  const specialSymbols={
    geometry:[['∠','angle'],['°','degrees'],['△','triangle'],['∥','parallel'],['⊥','perpendicular'],['∼','similar'],['≅','congruent figures'],['√','square root']],
    algebra:[['±','plus or minus'],['√','square root'],['∑','sum'],['≠','not equal to'],['≤','less than or equal to'],['≥','greater than or equal to'],['∈','element of'],['ℝ','real numbers']],
    combinatorics:[['∪','union'],['∩','intersection'],['∅','empty set'],['∈','element of'],['⊆','subset'],['∑','sum'],['≤','less than or equal to'],['≥','greater than or equal to']],
    'proof-methods':[['∀','for all'],['∃','there exists'],['¬','negation'],['∧','and'],['∨','or'],['≠','not equal to'],['≤','less than or equal to'],['≥','greater than or equal to']]
  };
  const proofSymbols=specialSymbols[topicSlug]?
    [...specialSymbols[topicSlug],['²','squared'],['³','cubed'],['⇒','implies'],['⇔','if and only if']]:[
    ['∣','divides'],['∤','does not divide'],['≡','congruent to'],['≠','not equal to'],
    ['²','squared'],['³','cubed'],['≤','less than or equal to'],['≥','greater than or equal to'],
    ['∈','element of'],['ℤ','integers'],['⇒','implies'],['⇔','if and only if']
  ];
  function problem(item){
    const disclosure=(name,symbol,content)=>`<details><summary>${icon(symbol)}${name}</summary><div>${content}</div></details>`;
    const scratch=`<div class="proof">
        <div class="proof-editor">
          <div class="symbols" role="toolbar" aria-label="Insert a mathematical symbol">
            ${proofSymbols.map(([symbol,name])=>`<button type="button" title="Insert ${name}" aria-label="Insert ${name}">${symbol}</button>`).join('')}
          </div>
          <label for="working" class="visually-hidden">Your proof</label>
          <textarea id="working" rows="6" placeholder="Write your reasoning here…" spellcheck="false"></textarea>
        </div>
        <div role="status" id="draft-status"></div>
      </div>`;
    return `<p class="problem-text">${notation(item.q)}</p>`+
      (item.k==='Problem'?disclosure('Write a proof','pencilLine',scratch):'')+
      (item.h?disclosure('Hint','lightbulb','<p>'+notation(item.h)+'</p>'):'')+
      (item.s?disclosure('Worked solution','bookOpenCheck','<p>'+notation(item.s)+'</p>'):'');
  }

  function quickCheck(q){
    return `<section class="lesson-check" aria-labelledby="quick-title">
      <h3 id="quick-title">${icon('circleCheck')} Quick check</h3>
      <p id="mini-prompt">${rich(q.prompt)}</p>
      <div class="check-options" role="group" aria-labelledby="mini-prompt">
        ${q.options.map((v,i)=>`<button type="button" data-option="${i}" aria-pressed="false">${esc(v)}</button>`).join('')}
      </div>
      <div class="check-explanation" role="status"></div>
    </section>`;
  }

  function bindCheck(q,item){
    const buttons=[...reader.querySelectorAll('.check-options button')];
    const output=reader.querySelector('.check-explanation');
    function choose(i){
      attempts.set(item,i);
      buttons.forEach((button,j)=>{
        button.setAttribute('aria-pressed',j===i);
        button.toggleAttribute('data-correct',j===i&&j===q.right);
        button.toggleAttribute('data-wrong',j===i&&j!==q.right);
      });
      const ok=i===q.right;
      output.textContent=ok?'Correct. '+q.explanation:'Try again. '+q.hint;
      output.classList.toggle('right',ok);
    }
    buttons.forEach((button,i)=>button.onclick=()=>choose(i));
    if(attempts.has(item))choose(attempts.get(item));
  }

  let groupSize=4;
  function dotDemo(el) {
    el.innerHTML=`<div class="demo-tools">
      <label for="group-size">Group size</label>
      <div><button type="button" aria-label="Decrease group size">−</button>
        <select id="group-size">${Array.from({length:11},(_,i)=>`<option>${i+2}</option>`).join('')}</select>
        <button type="button" aria-label="Increase group size">+</button></div>
      </div>
      <div class="dot-field" aria-hidden="true"></div>
      <div class="division-caption" role="status"></div>`;
    const input=$('group-size'), [minus,plus]=el.querySelectorAll('button');
    function paint(n){
      groupSize=n;input.value=n;minus.disabled=n===2;plus.disabled=n===12;
      const groups=Math.floor(24/n), remainder=24%n;
      const cluster=(size,cls='')=>`<span class="dot-set ${cls}">${'<i></i>'.repeat(size)}</span>`;
      el.querySelector('.dot-field').innerHTML=cluster(n).repeat(groups)+(remainder?cluster(remainder,'rest'):'');
      el.querySelector('.division-caption').innerHTML=`<span>24 = ${groups} × ${n}${remainder?' + '+remainder:''}</span>
        <span>${remainder?'Remainder '+remainder:'No remainder'} · ${n} ${remainder?'∤':'∣'} 24</span>`;
    }
    input.onchange=()=>paint(+input.value);
    minus.onclick=()=>paint(groupSize-1);plus.onclick=()=>paint(groupSize+1);
    paint(groupSize);
  }

  // Index and filter controls
  const filterForm=$('filter-form');
  $('fst').closest('label').hidden=!subtopics.length;
  for(const [select,values] of [['fst',subtopics],['fk',kinds],['fl',levels]]) {
    for(const value of values) $(select).add(new Option(value,value));
  }
  function searchable(text) {
    return text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').toLowerCase();
  }
  const tokens=new Map(chapter.map(item=>{
    const text=document.createElement('div');
    text.innerHTML=noteFor(item)?.body||'';
    const printed=[...text.children].map(el=>el.textContent);
    return [item,searchable([item.n,item.st,item.k,item.l,item.q,...printed].join(' '))];
  }));
  const words=()=>searchable(find.value.trim()).split(/\s+/);
  function groupsBy(prefs) {
    const terms=words();
    const filtered=chapter.filter(m=>
      (!prefs.kind || m.k===prefs.kind) &&
      (!prefs.subtopic || m.st===prefs.subtopic) &&
      (!prefs.level || m.l===prefs.level) &&
      (!prefs.saved || status(m).saved) &&
      (!prefs.unfinished || !status(m).done) &&
      terms.every(w=>tokens.get(m).includes(w)));
    if(prefs.sort==='title')return [['A–Z',filtered.sort((a,b)=>a.n.localeCompare(b.n,'en'))]];
    const byKind=prefs.sort==='kind';
    const groups=byKind?kinds:prefs.sort==='reverse'?[...levels].reverse():levels;
    return groups.map(g=>[g,filtered.filter(m=>m[byKind?'k':'l']===g)]).filter(([,ms])=>ms.length);
  }
  function difficulty(level) {
    const index=levels.indexOf(level);
    if(index<0)return icon(symbols[level]||'listOrdered');
    return `<span aria-hidden="true" class="order-icon">${[0,1,2].map(i=>`<i class="${i>index?'dim':''}"></i>`).join('')}</span>`;
  }
  function describe(m) {
    const state=status(m);
    return m.n+', '+m.k+', '+m.l+(state.done?', completed':'')+(state.saved?', saved':'');
  }
  function chapterStats(){
    const amount=chapter.filter(m=>status(m).done).length;
    $('chapter-meter').max=chapter.length||1;
    $('chapter-meter').value=amount;
    $('completion').textContent=$('mobile-count').textContent=`${amount} of ${chapter.length} complete`;
  }
  function renderList(groups, reveal=false){
    const oldPos=list.scrollTop;
    const entries=Object.values(preferences).filter(Boolean).length;
    $('show-filters').classList.toggle('engaged',entries>0);
    $('show-filters').setAttribute('aria-label',entries?`Filter and sort, ${entries} active`:'Filter and sort');
    document.querySelector('.results-line').hidden=!entries&&!find.value.trim();
    $('result-summary').textContent=`${shown.length} of ${chapter.length} shown`;
    list.innerHTML=groups.filter(([,items])=>items.length).map(([group,items])=>{
      if(reveal && items.includes(current))folded.delete(group);
      return `<details data-section="${esc(group)}" ${folded.has(group)?'':'open'}>
        <summary>${difficulty(group)}${esc(group)} <span class="section-total">${items.length}</span></summary>
        ${items.map(m=>{
          const state=status(m);
          return `<a class="lesson-link${state.done?' completed':''}" href="#${idFor(m)}"
            aria-label="${esc(describe(m))}" ${m===current?'aria-current="page"':''}>
            ${icon(state.done?'circleCheck':symbols[m.k])}
            <span>${esc(m.n)}</span>${state.saved?icon('bookmark'):''}
          </a>`;
        }).join('')}
      </details>`;
    }).join('')||'<p class="index-empty">No matching lessons. Try a shorter search or clear the filters.</p>';
    for(const section of list.querySelectorAll('details')){
      section.ontoggle=()=>{
        if(!section.isConnected)return;
        const key=section.dataset.section;
        if(section.open)folded.delete(key);
        else folded.add(key);
      };
    }
    list.scrollTop=oldPos;
    if(reveal)revealIndexEntry();
    chapterStats();
  }
  function revealIndexEntry(){
    const link=list.querySelector('[aria-current]');
    if(!link || !list.clientHeight)return;
    const row=link.getBoundingClientRect(),box=list.getBoundingClientRect();
    if(row.top<box.top || row.bottom>box.bottom)list.scrollTop+=row.top-box.top-list.clientHeight*.3;
  }

  function clearSearch(){
    find.value='';
    preferences={};
    folded.clear();
  }
  function getForm(){
    return Object.fromEntries(new FormData(filterForm));
  }
  function resultCount(){
    const n=groupsBy(getForm()).reduce((total,[,items])=>total+items.length,0);
    $('apply-filters').textContent=`Show ${n} result${n===1?'':'s'}`;
  }
  $('show-filters').onclick=()=>{
    for(const control of filterForm.elements){
      if(!control.name)continue;
      if(control.type==='checkbox')control.checked=!!preferences[control.name];
      else control.value=preferences[control.name] || '';
    }
    resultCount();
    filters.showModal();
  };
  filterForm.onchange=resultCount;
  $('reset-filters').onclick=()=>{filterForm.reset();resultCount()};
  $('cancel-filters').onclick=()=>filters.close();
  filterForm.onsubmit=event=>{
    event.preventDefault();
    preferences=getForm();
    filters.close();
    folded.clear();
    applyFilters();
    if(drawer.open&&shown.length===1)openLesson(shown[0]);
  };
  $('clear-all').onclick=()=>{clearSearch();applyFilters();find.focus({preventScroll:true})};
  $('show-all').onclick=()=>{clearSearch();applyFilters();focusArticle()};
  find.oninput=()=>{folded.clear();applyFilters()};
  find.onkeydown=e=>{
    if((e.key==='Enter'||e.key==='ArrowDown')&&shown.length){
      e.preventDefault();
      if(e.key==='Enter')openLesson(shown[0]);
      else {
        const first=list.querySelector('details');
        first.open=true;
        first.querySelector('a').focus();
      }
    }
  };
  function attachIndex(){
    if(!compact.matches && drawer.open)drawer.close();
    (compact.matches?drawer:$('chapter-rail')).append($('chapter-index'));
    if(compact.matches)focusMode=false;
    study.classList.toggle('reading-only',focusMode);
    syncFocus();
    revealIndexEntry();
  }
  $('show-index').onclick=()=>{
    drawer.showModal();
    $('hide-index').focus({preventScroll:true});
    revealIndexEntry();
  };
  $('hide-index').onclick=()=>drawer.close();
  compact.addEventListener('change',attachIndex);
  for(const modal of [filters,drawer]){
    modal.addEventListener('click',e=>{
      if(e.target!==modal)return;
      const r=modal.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
    });
  }

  // Keep controls and progress in sync without rebuilding the student's open proof.
  const initialItem=current;
  function syncFocus(){
    const button=reader.querySelector('.focus-switch');
    if(!button)return;
    button.setAttribute('aria-pressed',focusMode);
    button.title=focusMode?'Show contents (Esc)':'Focus on this lesson';
    button.innerHTML=expandIcon(focusMode);
  }
  function setFocusMode(on){
    focusMode=on&&!compact.matches;
    study.classList.toggle('reading-only',focusMode);
    syncFocus();
    if(!focusMode)revealIndexEntry();
  }
  function syncStatus(){
    const state=status(current);
    const save=reader.querySelector('.saved'), done=reader.querySelector('.mark-complete');
    save.setAttribute('aria-pressed',!!state.saved);
    save.title=state.saved?'Remove from saved':'Save for later';
    reader.querySelector('.saved-link').hidden=!state.saved;
    done.setAttribute('aria-pressed',!!state.done);
    done.title=state.done?'Mark as unfinished':'Mark as complete';
    done.innerHTML=icon(state.done?'circleCheck':'check')+(state.done?'Completed':current.k==='Problem'?'Mark solved':'Mark complete');
  }
  function stepLinks(){
    const index=shown.indexOf(current);
    const prev=shown[index-1],next=shown[index+1];
    const steps=reader.querySelector('.lesson-steps');
    const link=(item,forward)=>item?`<a class="${forward?'forward':'backward'}" href="#${idFor(item)}" rel="${forward?'next':'prev'}">
      ${forward?'':icon('arrowLeft')}
      <span><small>${forward?'Next':'Previous'}</small><strong>${esc(item.n)}</strong></span>
      ${forward?icon('arrowRight'):''}</a>`:'';
    steps.hidden=shown.length===1;
    steps.innerHTML=link(prev,false)+(!next||!prev?`<span class="position">${index+1} / ${shown.length}</span>`:'')+link(next,true);
  }
  function renderArticle(){
    reader.hidden=!current;
    blank.hidden=!!current;
    if(!current){
      reader.replaceChildren();
      setFocusMode(false);
      if(!chapter.length){
        blank.querySelector('h2').textContent='No materials yet';
        blank.querySelector('p').textContent='This topic is empty.';
        $('show-all').hidden=true;
        return;
      }
      blank.querySelector('p').textContent=preferences.saved
        ?'No saved items match these filters. Use the bookmark on a lesson to save it for later.'
        :'Try another search or clear your filters to browse the whole chapter.';
      return;
    }
    const item=current, note=noteFor(item);
    // A status change or a filter which retains this lesson should leave open details intact.
    if(reader.firstElementChild?.id!==idFor(item)){
      reader.innerHTML=`<article id="${idFor(item)}" aria-labelledby="lesson-name" tabindex="-1">
        <div class="lesson-top">
          <div class="lesson-source">
            <span class="lesson-label" data-kind="${esc(item.k)}">${icon(symbols[item.k])}${esc(item.k)}</span>
            <span>${esc(item.l)}</span>${item.st?'<span>'+esc(item.st)+'</span>':''}
          </div>
          <div class="lesson-options">
            <button class="quiet saved" type="button" aria-label="Save for later">${icon('bookmark')}</button>
            <button class="quiet focus-switch" type="button" aria-label="Focus mode"></button>
          </div>
        </div>
        <h2 id="lesson-name">${esc(item.n)}</h2>
        <div class="lesson-text">${note?note.body+quickCheck(note.check):problem(item)}</div>
        <div class="finish">
          <button class="btn mark-complete" type="button"></button>
          <a class="saved-link" href="progress.html#review">Saved lessons ${icon('arrowUpRight')}</a>
        </div>
        <nav class="lesson-steps" aria-label="Other lessons"></nav>
      </article>`;
      if(note)bindCheck(note.check,item);
      else if(item.k==='Problem'){
        // Drafts follow the permanent material key even when a topic changes.
        const key='aimo-proof:'+itemKey(item);
        const draft=read(key)??read('number-theory-proof:'+itemKey(item));
        Notebook.bindDraft('working',draft,value=>write(key,value));
      }
      if($('dot-demo'))dotDemo($('dot-demo'));
      if($('explore'))explore(item.id);
      syncFocus();
    }
    syncStatus();
    stepLinks();
  }
  function populate(preferred,reveal){
    const groups=groupsBy(preferences);
    shown=groups.flatMap(([,items])=>items);
    current=shown.includes(preferred)?preferred:shown[0]||null;
    renderList(groups,reveal);
    renderArticle();
  }
  function focusArticle(align=false){
    const target=reader.firstElementChild||blank.querySelector('h2');
    target.focus({preventScroll:true});
    if(align || study.getBoundingClientRect().top < document.querySelector('.mast').getBoundingClientRect().bottom ||
        target.getBoundingClientRect().top>window.innerHeight*.55 || compact.matches){
      study.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  let lastSelected=initialItem;
  function applyFilters(){
    const prior=current;
    populate(current||lastSelected,true);
    if(current && prior!==current && byId.has(location.hash.slice(1))){
      history.replaceState(null,'','#'+idFor(current));
    }
    if(!drawer.open && prior!==current && study.getBoundingClientRect().top<0){
      study.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function openLesson(item,{push=true,align=true}={}){
    if(drawer.open)drawer.close();
    if(filters.open)filters.close();
    if(!shown.includes(item))clearSearch();
    populate(item,true);
    lastSelected=item;
    write(cursorKey,itemKey(item));
    const hash='#'+idFor(item);
    if(push&&location.hash!==hash)history.pushState(null,'',hash);
    focusArticle(align);
  }
  function handleLink(event){
    const link=event.target.closest('a');
    if(!link || link.pathname!==location.pathname || event.button ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    const item=byId.get(link.hash.slice(1));
    if(!item)return;
    event.preventDefault();
    const dialog=link.closest('dialog');
    if(dialog?.open)dialog.close();
    openLesson(item,{align:!list.contains(link)});
  }
  list.addEventListener('click',handleLink);
  reader.addEventListener('click',handleLink);
  $('results').addEventListener('click',handleLink);
  reader.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.classList.contains('focus-switch')){
      setFocusMode(!focusMode);
      return;
    }
    const key=button.classList.contains('saved')?'saved':
      button.classList.contains('mark-complete')?'done':null;
    if(!key)return;
    const item=current;
    update(item,{[key]:!status(item)[key]});
    applyFilters();
    if(item===current)animateFeedback(button);
    else focusArticle();
  });
  $('random-problem').hidden=!chapter.some(m=>m.k==='Problem');
  $('random-problem').onclick=()=>{
    const pool=chapter.filter(item=>item.k==='Problem'&&item!==current);
    if(!pool.length){focusArticle(true);return;}
    const unfinished=pool.filter(item=>!status(item).done);
    const options=unfinished.length?unfinished:pool;
    openLesson(options[Math.floor(Math.random()*options.length)]);
  };
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&focusMode&&!document.querySelector('dialog[open],.topic-nav[open]'))setFocusMode(false);
  });
  window.addEventListener('hashchange',()=>{
    const item=byId.get(location.hash.slice(1));
    if(item)openLesson(item,{push:false});
    else if(!location.hash)openLesson(initialItem,{push:false,align:false});
  });
  window.addEventListener('storage',event=>{
    if(!event.key||event.key===Notebook.keys.progress){
      applyFilters();
      if(filters.open)resultCount();
    }
  });
  attachIndex();
  populate(initialItem,true);
  document.fonts.ready.then(revealIndexEntry);
  if(byId.has(location.hash.slice(1))){
    write(cursorKey,itemKey(initialItem));
    requestAnimationFrame(()=>study.scrollIntoView({block:'start',behavior:'instant'}));
  }
})();

