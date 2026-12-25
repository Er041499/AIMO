'use strict';

// One source for chapter pages, studio previews and editable lesson fields.
const Lesson = (() => {
  const { $, icon, escape:esc } = Notebook;
  const attempts=new WeakMap();
  const lessons = {
    // Divisibility rules and basic properties
    0: {
      blocks: [
        {"kind":"text","text":"We write ~a ∣ b~ and say “~a~ divides ~b~” when ~b~ is an integer multiple of ~a~."},
        {"kind":"formula","text":"a ∣ b   ⟺   b = ak,    k ∈ ℤ"},
        {"kind":"heading","text":"Divisibility in action"},
        {"kind":"text","text":"Take 24 dots. Can you split them into equal groups without leaving any behind? Change the group size to see the remainder."},
        {"kind":"diagram","text":"0"},
        {"kind":"heading","text":"Linear combinations"},
        {"kind":"text","text":"If ~d ∣ a~ and ~d ∣ b~, then ~d ∣ (ax + by)~ for any integers ~x~ and ~y~. Write ~a = dm~ and ~b = dn~. Factoring out ~d~ gives ~ax + by = d(mx + ny)~."},
        {"kind":"heading","text":"Prime factors and digit tests"},
        {"kind":"text","text":"Every integer greater than 1 has a unique factorization into primes, up to the order of the factors. This is the Fundamental Theorem of Arithmetic."},
        {"kind":"list","text":"For 3 or 9, add the digits. The original number is divisible by the chosen divisor exactly when the sum is.\nFor 11, alternate addition and subtraction. If the result is a multiple of 11, including zero, the original number is too."}
      ],
      check: {"prompt":"Which number is divisible by both 9 and 11?","options":["1,287","1,314","1,375"],"right":0,"explanation":"The digits of 1,287 sum to 18, and 1 − 2 + 8 − 7 = 0. Both tests pass.","hint":"Check both the ordinary digit sum and the alternating sum."}
    },
    // Factoring tricks
    1: {
      blocks: [
        {"kind":"text","text":"Look for a product hiding inside a sum. A difference of squares gives one of the most useful factorizations."},
        {"kind":"formula","text":"a^{2} − b^{2} = (a − b)(a + b)"},
        {"kind":"heading","text":"Completing the product"},
        {"kind":"text","text":"For a term ~xy~ accompanied by ~x~ and ~y~, add 1 to complete the product. This move is sometimes called Simon’s favorite factoring trick."},
        {"kind":"formula","text":"xy + x + y + 1 = (x + 1)(y + 1)","wide":true},
        {"kind":"heading","text":"A worked example"},
        {"kind":"text","text":"Solve ~xy + x + y = 20~ in positive integers. Adding 1 to both sides gives ~(x + 1)(y + 1) = 21~."},
        {"kind":"text","text":"Both factors are at least 2, so the ordered factor pairs are ~(3, 7)~ and ~(7, 3)~. Subtract 1 from each coordinate to get ~(x, y) = (2, 6)~ or ~(6, 2)~."}
      ],
      check: {"prompt":"How many ordered positive integer solutions does ~xy + x + y = 15~ have?","options":["2","3","4"],"right":1,"explanation":"The product is 16. The factor pairs (2, 8), (4, 4) and (8, 2) all work.","hint":"Add 1 and count ordered pairs of factors greater than 1."}
    },
    // Euclidean algorithm and Bézout’s identity
    3: {
      blocks: [
        {"kind":"text","text":"When you divide ~a~ by ~b~, subtracting a multiple of ~b~ preserves every common divisor. For positive integers this gives the Euclidean algorithm."},
        {"kind":"formula","text":"gcd(a, b) = gcd(b, a mod b)","wide":true},
        {"kind":"heading","text":"Follow the remainders"},
        {"kind":"text","text":"To find ~gcd(84, 36)~, repeat division until the remainder is zero."},
        {"kind":"formula","text":"84 = 2 · 36 + 12\n36 = 3 · 12 + 0"},
        {"kind":"text","text":"The last nonzero remainder is 12. Substituting backward also expresses it as ~12 = 84 − 2 · 36~."},
        {"kind":"heading","text":"Bézout’s identity"},
        {"kind":"text","text":"For integers ~a~ and ~b~ that are not both zero, there exist integers ~x~ and ~y~ with ~gcd(a, b) = ax + by~."},
        {"kind":"text","text":"For example, a common divisor of consecutive integers divides ~(n + 1) − n = 1~, so ~gcd(n, n + 1) = 1~."}
      ],
      check: {"prompt":"What is ~gcd(252, 105)~?","options":["7","21","42"],"right":1,"explanation":"252 − 2 · 105 = 42, then 105 − 2 · 42 = 21. The next remainder is zero.","hint":"Use the remainder of 252 divided by 105, then repeat."}
    },
    // p-adic valuation and Legendre’s formula
    6: {
      blocks: [
        {"kind":"text","text":"For a prime ~p~ and a nonzero integer ~n~, the valuation ~v_{p}(n)~ counts how many copies of ~p~ appear in the prime factorization of the absolute value of ~n~."},
        {"kind":"formula","text":"v_{p}(n) = max { e ≥ 0 ∣ p^{e} ∣ n }","wide":true},
        {"kind":"heading","text":"Products and sums"},
        {"kind":"list","text":"For nonzero integers ~a~ and ~b~, we have ~v_{p}(ab) = v_{p}(a) + v_{p}(b)~.\nWhen ~a + b ≠ 0~, the valuation ~v_{p}(a + b)~ is at least ~min(v_{p}(a), v_{p}(b))~. Equality holds whenever the two valuations differ."},
        {"kind":"heading","text":"Counting factors in a factorial"},
        {"kind":"text","text":"Legendre’s formula counts multiples of ~p~, then additional factors contributed by multiples of ~p^{2}~, ~p^{3}~ and so on."},
        {"kind":"formula","text":"v_{p}(n!) = ⌊n/p⌋ + ⌊n/p^{2}⌋ + ⌊n/p^{3}⌋ + ⋯","wide":true},
        {"kind":"text","text":"For example, ~v_{5}(30!) = 6 + 1 = 7~. The number 25 contributes the extra factor of 5."}
      ],
      check: {"prompt":"How many trailing zeros does ~100!~ have in base 10?","options":["20","24","25"],"right":1,"explanation":"Each zero needs a 2 and a 5. There are more factors of 2, so count the factors of 5. There are 20 + 4 = 24.","hint":"Count the multiples of 5, then count the multiples of 25 again."}
    },
    // Congruences and modular operations
    9: {
      blocks: [
        {"kind":"text","text":"Two integers are congruent modulo a positive integer ~n~ when they leave the same remainder upon division by ~n~."},
        {"kind":"formula","text":"a ≡ b  (mod n)   ⟺   n ∣ (a − b)","wide":true},
        {"kind":"heading","text":"Calculating with remainders"},
        {"kind":"text","text":"You can add, subtract or multiply congruences with the same modulus. Raising both sides to the same positive integer power also works. If ~a ≡ b (mod n)~, then ~a^{k} ≡ b^{k} (mod n)~."},
        {"kind":"heading","text":"Patterns worth knowing"},
        {"kind":"list","text":"Squares modulo 4 are 0 or 1.\nSquares modulo 8 are 0, 1 or 4.\nCubes modulo 9 are 0, 1 or 8."},
        {"kind":"text","text":"A single missing remainder can rule out every possible integer solution to an equation."}
      ],
      check: {"prompt":"Which remainder can a sum of two squares never leave modulo 4?","options":["1","2","3"],"right":2,"explanation":"Each square leaves 0 or 1. Adding the two remainders gives only 0, 1 or 2.","hint":"List the remainders of the squares of 0, 1, 2 and 3."}
    },
    // Finding last digits and small moduli
    10: {
      blocks: [
        {"kind":"text","text":"The last digit of a positive integer is its remainder modulo 10. For a large power, look for a repeating pattern in the remainders."},
        {"kind":"heading","text":"A four-step cycle"},
        {"kind":"text","text":"For powers of 7, the last digits repeat every four steps."},
        {"kind":"formula","text":"7^{1} ≡ 7,    7^{2} ≡ 9,    7^{3} ≡ 3,    7^{4} ≡ 1    (mod 10)","wide":true},
        {"kind":"text","text":"Since ~2026 = 4 · 506 + 2~, the first 506 complete cycles leave a factor congruent to 1. This gives ~7^{2026} ≡ 7^{2} ≡ 9 (mod 10)~."},
        {"kind":"heading","text":"Another route"},
        {"kind":"text","text":"You can also work modulo 2 and modulo 5. The two remainders together determine one residue modulo 10."}
      ],
      check: {"prompt":"What is the last digit of ~7^{2031}~?","options":["1","3","7","9"],"right":1,"explanation":"2031 leaves remainder 3 when divided by 4, so use the third digit of the cycle.","hint":"Divide the exponent by the length of the cycle."}
    },
    // Fermat’s little theorem and Euler’s theorem
    12: {
      blocks: [
        {"kind":"text","text":"If ~p~ is prime and ~p ∤ a~, Fermat’s little theorem gives a shortcut for large powers."},
        {"kind":"formula","text":"a^{p − 1} ≡ 1   (mod p)"},
        {"kind":"text","text":"Equivalently, ~a^{p} ≡ a (mod p)~ for every integer ~a~, including multiples of ~p~."},
        {"kind":"heading","text":"From primes to composite moduli"},
        {"kind":"text","text":"Euler’s theorem extends this idea. If ~n~ is positive and ~gcd(a, n) = 1~, then"},
        {"kind":"formula","text":"a^{φ(n)} ≡ 1   (mod n)"},
        {"kind":"text","text":"The totient ~φ(n)~ counts integers from 1 through ~n~ that are coprime to ~n~. For example, ~φ(10) = 4~ because 1, 3, 7 and 9 are coprime to 10."}
      ],
      check: {"prompt":"What is the remainder of ~3^{101}~ when divided by 7?","options":["2","4","5","6"],"right":2,"explanation":"Since 101 = 6 · 16 + 5, evaluate 3⁵ modulo 7. The remainder of 243 is 5.","hint":"Fermat’s little theorem lets you remove blocks of six factors of 3."}
    },
    // Chinese Remainder Theorem
    13: {
      blocks: [
        {"kind":"text","text":"Suppose ~m~ and ~n~ are coprime positive integers. Given any integers ~a~ and ~b~, the system"},
        {"kind":"formula","text":"x ≡ a   (mod m)\nx ≡ b   (mod n)"},
        {"kind":"text","text":"has a unique solution modulo ~mn~. Every other solution differs from it by a multiple of ~mn~."},
        {"kind":"heading","text":"Satisfying both congruences"},
        {"kind":"text","text":"Find ~x~ such that ~x ≡ 2 (mod 3)~ and ~x ≡ 3 (mod 5)~. In one period of length 15, the second condition allows 3, 8 and 13. Only 8 leaves remainder 2 upon division by 3."},
        {"kind":"formula","text":"x ≡ 8   (mod 15)"},
        {"kind":"text","text":"To see uniqueness, take two solutions. Their difference is divisible by both 3 and 5, hence by 15."}
      ],
      check: {"prompt":"Which is the least positive integer congruent to 1 modulo 4 and 2 modulo 5?","options":["7","12","17"],"right":2,"explanation":"The candidates below 20 that leave 2 modulo 5 are 2, 7, 12 and 17. Only 17 leaves 1 modulo 4.","hint":"Add 5 repeatedly to 2. Which candidate leaves 1 modulo 4?"}
    },
    // Wilson’s theorem and modular inverses
    15: {
      blocks: [
        {"kind":"text","text":"When ~gcd(a, n) = 1~, there is a unique inverse ~a^{−1}~ modulo ~n~. Multiplying by this inverse gives ~a · a^{−1} ≡ 1 (mod n)~."},
        {"kind":"heading","text":"Wilson’s theorem"},
        {"kind":"text","text":"For each prime ~p~, the product of the nonzero residues satisfies"},
        {"kind":"formula","text":"(p − 1)! ≡ −1   (mod p)"},
        {"kind":"heading","text":"Pair each number with its inverse"},
        {"kind":"text","text":"For an odd prime, the only self-inverse residues are 1 and ~p − 1~. Indeed, ~x^{2} ≡ 1 (mod p)~ implies ~p ∣ (x − 1)(x + 1)~, so ~x ≡ 1~ or ~x ≡ −1~ modulo ~p~."},
        {"kind":"text","text":"Every other nonzero residue pairs with a distinct inverse. Each pair contributes 1, leaving ~1 · (p − 1) ≡ −1 (mod p)~. For ~p = 2~, the result follows directly from ~1! ≡ −1 (mod 2)~."}
      ],
      check: {"prompt":"What is the multiplicative inverse of 5 modulo 13?","options":["3","5","8","11"],"right":2,"explanation":"5 · 8 = 40 = 3 · 13 + 1. The product leaves remainder 1.","hint":"Look for an option whose product with 5 is one more than a multiple of 13."}
    },
    // Orders modulo n
    16: {
      blocks: [
        {"kind":"text","text":"If ~gcd(a, n) = 1~ and ~n > 1~, the multiplicative order ~ord_{n}(a)~ is the smallest positive integer ~k~ such that ~a^{k} ≡ 1 (mod n)~."},
        {"kind":"formula","text":"a^{m} ≡ 1   (mod n)    ⟺    ord_{n}(a) ∣ m","wide":true},
        {"kind":"text","text":"For any positive ~m~, divide ~m~ by the order. Only the remainder affects the power modulo ~n~, and a smaller positive remainder cannot give 1. By Euler’s theorem, the order therefore divides ~φ(n)~."},
        {"kind":"heading","text":"Reducing an exponent"},
        {"kind":"text","text":"Modulo 7, the first three powers of 2 are congruent to 2, 4 and 1. The order is 3. Since ~100 = 3 · 33 + 1~, we can reduce the calculation to one factor."},
        {"kind":"formula","text":"2^{100} ≡ 2^{99 + 1} ≡ 2    (mod 7)"}
      ],
      check: {"prompt":"What is the order of 3 modulo 13?","options":["2","3","6","12"],"right":1,"explanation":"The residues of 3, 9 and 27 are 3, 9 and 1. The first return to 1 is at exponent 3.","hint":"Compute successive powers of 3 until the first remainder of 1."}
    },
    // Core algebraic identities
    18: {
      blocks: [
        {"kind":"text","text":"A square with side ~a + b~ can be split into two squares and two equal rectangles. Their areas give the identity"},
        {"kind":"formula","text":"(a + b)² = a² + 2ab + b²"},
        {"kind":"heading","text":"Where the middle term comes from"},
        {"kind":"text","text":"Change the cut in the square. Each rectangle has area ~ab~, so the two together contribute ~2ab~."},
        {"kind":"diagram","text":"18"},
        {"kind":"text","text":"For subtraction, replace ~b~ by ~−b~. This gives ~(a − b)² = a² − 2ab + b²~. Multiplying the two different factors gives ~a² − b² = (a − b)(a + b)~."},
        {"kind":"text","text":"For cubes, use ~a³ ± b³ = (a ± b)(a² ∓ ab + b²)~. For three terms, ~(a + b + c)² = a² + b² + c² + 2(ab + bc + ca)~."},
        {"kind":"text","text":"Sophie Germain’s identity follows by subtracting ~(2ab)²~ from ~(a² + 2b²)²~. This factors ~a⁴ + 4b⁴~ into ~(a² + 2b² − 2ab)(a² + 2b² + 2ab)~."}
      ],
      check: {"prompt":"What is the coefficient of ~x~ in ~(x + 5)²~?","options":["5","10","25"],"right":1,"explanation":"Each of the two rectangles contributes 5x.","hint":"Count both rectangles."}
    },
    // Completing the square
    19: {
      blocks: [
        {"kind":"text","text":"To expose the minimum of a quadratic, turn the variable terms into a square."},
        {"kind":"formula","text":"x² + bx = (x + b/2)² − b²/4"},
        {"kind":"heading","text":"Finding the lowest value"},
        {"kind":"text","text":"Write ~x² − 6x + 10 = (x − 3)² + 1~. The square cannot be negative. It vanishes at ~x = 3~, so the minimum is 1. The same rewrite helps solve quadratic equations."}
      ],
      check: {"prompt":"What is the minimum of ~x² + 8x + 19~?","options":["3","4","19"],"right":0,"explanation":"The expression is (x + 4)² + 3.","hint":"Take half the coefficient of x, then square it."}
    },
    // Vieta’s formulas
    21: {
      blocks: [
        {"kind":"text","text":"If ~r~ and ~s~ are the roots of ~x² + px + q = 0~, compare coefficients with ~(x − r)(x − s)~."},
        {"kind":"formula","text":"r + s = −p,    rs = q"},
        {"kind":"heading","text":"Working without solving"},
        {"kind":"text","text":"Suppose ~r + s = 5~ and ~rs = 3~. Then ~r² + s² = (r + s)² − 2rs = 19~."},
        {"kind":"text","text":"Similarly, ~r³ + s³ = (r + s)³ − 3rs(r + s) = 125 − 45 = 80~."}
      ],
      check: {"prompt":"For ~x² − 7x + 10 = 0~, find ~r² + s²~.","options":["39","29","49"],"right":1,"explanation":"The sum is 7 and the product is 10, so 49 − 20 = 29.","hint":"Subtract twice the product from the square of the sum."}
    },
    // Strategic substitutions
    22: {
      blocks: [
        {"kind":"text","text":"A useful substitution captures a repeated expression. For nonzero ~x~, let ~u = x + 1/x~."},
        {"kind":"formula","text":"x² + 1/x² = u² − 2"},
        {"kind":"heading","text":"A substitution for triangle sides"},
        {"kind":"text","text":"Ravi’s substitution writes the sides of a triangle as ~a = y + z~, ~b = z + x~ and ~c = x + y~. The triangle inequalities guarantee that ~x~, ~y~ and ~z~ are positive. For instance, ~2x = b + c − a~."}
      ],
      check: {"prompt":"If ~x + 1/x = 4~, find ~x² + 1/x²~.","options":["8","16","14"],"right":2,"explanation":"Squaring 4 gives 16, including a cross term of 2.","hint":"Expand the square of the given expression."}
    },
    // Telescoping sums and products
    24: {
      blocks: [
        {"kind":"text","text":"To telescope a sum, express each term as the difference of two consecutive values."},
        {"kind":"formula","text":"1/(k(k + 1)) = 1/k − 1/(k + 1)","wide":true},
        {"kind":"heading","text":"Watch the middle terms cancel"},
        {"kind":"text","text":"Sum from ~k = 1~ through ~n~. The first terms are ~(1 − 1/2) + (1/2 − 1/3)~. Each negative fraction cancels the next positive one, leaving ~1 − 1/(n + 1)~."},
        {"kind":"text","text":"Products can telescope too. Multiplying ~k/(k + 1)~ over the same range leaves ~1/(n + 1)~."}
      ],
      check: {"prompt":"What is the sum of ~1/(k(k + 1))~ for ~k = 1~ through ~9~?","options":["8/9","9/10","1"],"right":1,"explanation":"Only 1 and −1/10 survive.","hint":"Write out the final negative term."}
    },
    // AM–GM (Cauchy’s mean inequality)
    27: {
      blocks: [
        {"kind":"text","text":"For nonnegative numbers, the arithmetic mean is at least the geometric mean. For two numbers this says"},
        {"kind":"formula","text":"(a + b)/2 ≥ √(ab)"},
        {"kind":"heading","text":"When equality holds"},
        {"kind":"text","text":"For ~n~ terms, ~(a₁ + … + aₙ)/n ≥ (a₁⋯aₙ)^{1/n}~. Equality holds exactly when all the terms are equal."},
        {"kind":"text","text":"Use ~a²~ and ~b²~ to get ~a² + b² ≥ 2ab~. Using ~a~ and ~1/a~ with ~a > 0~ gives ~a + 1/a ≥ 2~."}
      ],
      check: {"prompt":"If ~a > 0~, when does ~a + 1/a = 2~?","options":["a = 1","a = 2","a = 1/2"],"right":0,"explanation":"Equality requires a = 1/a. The positive solution is 1.","hint":"Set the two terms equal."}
    },
    // Balancing terms in AM–GM
    28: {
      blocks: [
        {"kind":"text","text":"For ~x > 0~, split ~16/x~ into two equal terms. Now the product of the three terms is always 64."},
        {"kind":"formula","text":"x² + 8/x + 8/x ≥ 3∛64 = 12"},
        {"kind":"heading","text":"Checking the equality case"},
        {"kind":"text","text":"Equality requires ~x² = 8/x~, so ~x³ = 8~ and ~x = 2~. At this value the expression really is 12."}
      ],
      check: {"prompt":"Which ~x > 0~ minimizes ~x² + 54/x~?","options":["2","3","6"],"right":1,"explanation":"The three terms x², 27/x and 27/x are equal at x = 3.","hint":"Split 54/x in half."}
    },
    // Cauchy–Schwarz inequality
    30: {
      blocks: [
        {"kind":"text","text":"The squared dot product of two real vectors cannot exceed the product of their squared lengths."},
        {"kind":"formula","text":"(a₁b₁ + … + aₙbₙ)² ≤ (a₁² + … + aₙ²)(b₁² + … + bₙ²)","wide":true},
        {"kind":"heading","text":"An upper bound"},
        {"kind":"text","text":"Apply the inequality to ~(3, 4)~ and ~(x, y)~ with ~x² + y² = 1~. It gives ~(3x + 4y)² ≤ 25~."},
        {"kind":"text","text":"Equality holds when the vectors are linearly dependent, including when either is zero. Here ~(3/5, 4/5)~ attains the maximum 5."}
      ],
      check: {"prompt":"For ~x² + y² = 1~, how large can ~5x + 12y~ be?","options":["12","17","13"],"right":2,"explanation":"The length of (5, 12) is 13. Take (x, y) = (5/13, 12/13).","hint":"Find the length of the coefficient vector."}
    },
    // Titu’s lemma (Engel form)
    31: {
      blocks: [
        {"kind":"text","text":"For real numerators and positive denominators, the Engel form of Cauchy–Schwarz combines fractions into one bound."},
        {"kind":"formula","text":"a₁²/x₁ + … + aₙ²/xₙ ≥ (a₁ + … + aₙ)²/(x₁ + … + xₙ)","wide":true},
        {"kind":"heading","text":"Swapping denominators"},
        {"kind":"text","text":"For ~x, y > 0~, take the numerators ~x²~ and ~y²~ with denominators ~y~ and ~x~. The bound becomes ~(x + y)²/(y + x) = x + y~."}
      ],
      check: {"prompt":"What lower bound does this give for ~a²/2 + b²/3~ if ~a + b = 10~?","options":["20","25","50"],"right":0,"explanation":"The bound is 100 divided by 5.","hint":"Add the denominators."}
    },
    // Permutations, combinations and stars and bars
    36: {
      blocks: [
        {"kind":"text","text":"There are ~n!~ orders of ~n~ distinct objects. If only the selection of ~k~ objects matters, divide out the orderings within both groups."},
        {"kind":"formula","text":"C(n, k) = n! / (k!(n − k)!)"},
        {"kind":"heading","text":"Choosing from a row"},
        {"kind":"text","text":"Select dots to form a group of three. Choosing the same three in another order still gives the same group."},
        {"kind":"diagram","text":"36"},
        {"kind":"text","text":"For stars and bars, represent ~n~ identical objects by stars and separate them into ~k~ boxes with ~k − 1~ bars. Adjacent bars allow empty boxes. Choosing the bar positions gives ~C(n + k − 1, k − 1)~ nonnegative integer solutions to ~x₁ + … + x_{k} = n~."}
      ],
      check: {"prompt":"How many ways can 4 identical stars go into 3 labeled boxes if boxes may be empty?","options":["12","15","24"],"right":1,"explanation":"Choose two positions among six for the bars, giving 15.","hint":"Use 4 stars and 2 dividers."}
    },
    // Binomial identities
    37: {
      blocks: [
        {"kind":"text","text":"To select a group of size ~k~, separate the choices according to whether one particular person is included."},
        {"kind":"formula","text":"C(n, k) = C(n − 1, k − 1) + C(n − 1, k)","wide":true},
        {"kind":"heading","text":"Counting subsets"},
        {"kind":"text","text":"Adding all entries in row ~n~ of Pascal’s triangle gives ~2ⁿ~, since every element can be in or out."},
        {"kind":"text","text":"For ~n ≥ 1~, toggling one fixed element pairs each even-sized subset with an odd-sized one. The alternating sum of the row is zero."}
      ],
      check: {"prompt":"How many subsets of a 5-element set have even size?","options":["10","16","32"],"right":1,"explanation":"Exactly half of the 32 subsets have even size.","hint":"Toggle the first element to pair the two types."}
    },
    // Complementary counting
    38: {
      blocks: [
        {"kind":"text","text":"If several cases overlap, it can be easier to count everything outside them."},
        {"kind":"formula","text":"Wanted = Total − Excluded"},
        {"kind":"heading","text":"Four-digit numbers containing 7"},
        {"kind":"text","text":"There are ~9 · 10³ = 9000~ four-digit numbers. Without 7, the first digit has 8 choices and each remaining digit has 9. Subtract ~8 · 9³ = 5832~ from 9000 to get 3168."}
      ],
      check: {"prompt":"How many two-digit numbers contain a 7?","options":["18","19","20"],"right":0,"explanation":"There are 90 two-digit numbers, and 8 × 9 = 72 avoid 7.","hint":"The first digit cannot be zero."}
    },
    // Inclusion–Exclusion Principle (PIE)
    40: {
      blocks: [
        {"kind":"text","text":"When adding set sizes, subtract intersections to correct double counting."},
        {"kind":"formula","text":"∣A ∪ B∣ = ∣A∣ + ∣B∣ − ∣A ∩ B∣","wide":true},
        {"kind":"heading","text":"Counting multiples"},
        {"kind":"text","text":"Among 1 through 100, there are 50 multiples of 2 and 33 multiples of 3. The 16 multiples of 6 appear twice, leaving ~50 + 33 − 16 = 67~."},
        {"kind":"text","text":"For three sets, add their sizes, subtract each of the three pairwise intersections, then add the triple intersection once."}
      ],
      check: {"prompt":"How many integers from 1 to 30 are multiples of 3 or 5?","options":["14","16","12"],"right":0,"explanation":"There are 10 + 6 − 2 = 14. Both 15 and 30 were counted twice.","hint":"Subtract multiples of 15 once."}
    },
    // Double counting
    42: {
      blocks: [
        {"kind":"text","text":"Count the same collection in two ways. At a gathering, each handshake has two participants."},
        {"kind":"formula","text":"Sum of handshake counts = 2 × handshakes","wide":true},
        {"kind":"heading","text":"An even number of odd counts"},
        {"kind":"text","text":"Count pairs consisting of a handshake and one of its participants. Adding individual totals counts each handshake twice. The resulting sum is even, so an even number of people must have odd totals."}
      ],
      check: {"prompt":"The handshake counts are 3, 2, 2, 1. How many handshakes occurred?","options":["3","4","8"],"right":1,"explanation":"The sum is 8 and each handshake contributes twice.","hint":"How often does each handshake appear?"}
    },
    // Bijections
    43: {
      blocks: [
        {"kind":"text","text":"A bijection pairs every object in one set with exactly one object in another, with an inverse that recovers the original."},
        {"kind":"formula","text":"Positive compositions of n into k parts = C(n − 1, k − 1)","wide":true},
        {"kind":"heading","text":"Placing dividers"},
        {"kind":"text","text":"Line up ~n~ dots. Place one divider in each of ~k − 1~ distinct gaps among the ~n − 1~ gaps. Reading the group sizes gives an ordered list of positive parts. Their partial sums recover the divider positions."}
      ],
      check: {"prompt":"How many ordered triples of positive integers sum to 7?","options":["15","21","28"],"right":0,"explanation":"Choose two of the six gaps. There are 15 pairs.","hint":"There are six gaps between seven dots."}
    },
    // Graphs and the handshaking lemma
    45: {
      blocks: [
        {"kind":"text","text":"In a simple graph, edges connect distinct vertices and no pair has more than one edge. The degree of a vertex counts its incident edges."},
        {"kind":"formula","text":"Σ deg(v) = 2∣E∣"},
        {"kind":"heading","text":"The handshaking lemma"},
        {"kind":"text","text":"Every edge in ~E~ contributes 1 at each endpoint. The sum of degrees over all vertices in ~V~ is therefore even. It follows that the number of vertices of odd degree is even."}
      ],
      check: {"prompt":"What is the degree sum of a graph with 11 edges?","options":["11","22","44"],"right":1,"explanation":"Each of the 11 edges contributes two endpoints.","hint":"Count both endpoints."}
    },
    // Connectedness and trees
    46: {
      blocks: [
        {"kind":"text","text":"A graph is connected when every pair of vertices is joined by a path. A tree is a connected graph with no cycles."},
        {"kind":"formula","text":"Edges in a tree = n − 1"},
        {"kind":"heading","text":"Building a tree"},
        {"kind":"text","text":"Start with one vertex. Each new vertex needs just one edge to join the growing tree. Every connected graph contains a spanning tree, so it has at least ~n − 1~ edges."},
        {"kind":"text","text":"In a tree with at least two vertices, the two ends of a longest simple path are leaves. Any extra neighbor would extend the path or form a cycle."}
      ],
      check: {"prompt":"How many edges does a tree with 12 vertices have?","options":["10","11","12"],"right":1,"explanation":"Starting from one vertex takes 11 additions.","hint":"A tree has one fewer edge than vertices."}
    },
    // Modeling problems as graphs
    47: {
      blocks: [
        {"kind":"text","text":"Represent people, cities or states by vertices. Use edges for friendships, roads or allowed moves."},
        {"kind":"formula","text":"9 × 3 = 27"},
        {"kind":"heading","text":"Can everyone have three friends?"},
        {"kind":"text","text":"Suppose nine people each have exactly three friends in the group. Friendship is mutual, so the degree sum must be even. The proposed total of 27 is odd, which rules out this configuration."}
      ],
      check: {"prompt":"Which group could have exactly three friends per person?","options":["5 people","7 people","4 people"],"right":2,"explanation":"Four people can all be friends with one another. The other totals are odd.","hint":"Multiply each group size by three."}
    },
    // Eulerian circuits and trails
    49: {
      blocks: [
        {"kind":"text","text":"An Eulerian trail uses every edge once. A circuit also returns to its starting point. For a connected undirected graph, count the odd degrees."},
        {"kind":"formula","text":"Circuit → 0 odd vertices\nOpen trail → 2 odd vertices","wide":true},
        {"kind":"heading","text":"Pairing entrances and exits"},
        {"kind":"text","text":"Each time the trail enters an internal vertex it also leaves. Only two distinct endpoints can have an unpaired edge. Conversely, these degree conditions suffice in a connected graph."}
      ],
      check: {"prompt":"A connected graph has four odd-degree vertices. Can one trail cover every edge exactly once?","options":["Yes","No"],"right":1,"explanation":"One trail has at most two endpoints.","hint":"Pair each arrival with a departure."}
    },
    // Bipartite graphs and Mantel’s theorem
    52: {
      blocks: [
        {"kind":"text","text":"A graph is bipartite if its vertices can be split into two classes with every edge crossing between them. This is possible exactly when there is no odd cycle."},
        {"kind":"formula","text":"∣E∣ ≤ ⌊n²/4⌋"},
        {"kind":"heading","text":"Mantel’s theorem"},
        {"kind":"text","text":"The bound holds for every triangle-free simple graph on ~n~ vertices. Split the vertices as evenly as possible and draw every edge across the split to attain it."},
        {"kind":"text","text":"The complete bipartite graph has parts of sizes ~⌊n/2⌋~ and ~⌈n/2⌉~. Their product gives the bound."}
      ],
      check: {"prompt":"What is the largest number of edges in a triangle-free graph on 9 vertices?","options":["18","20","21"],"right":1,"explanation":"Split 9 into 4 and 5. Their product is 20.","hint":"Use the two closest integers that sum to 9."}
    },
    // Angles and circles
    54: {
      blocks: [
        {"kind":"text","text":"The three interior angles of a triangle add to 180°. Extending one side creates an exterior angle equal to the sum of the two remote interior angles."},
        {"kind":"formula","text":"∠A + ∠B + ∠C = 180°"},
        {"kind":"heading","text":"Angles on the same arc"},
        {"kind":"text","text":"Move the slider to change arc AB. The angle at the center is twice the angle at C because both intercept the same arc."},
        {"kind":"diagram","text":"54"},
        {"kind":"text","text":"Inscribed angles subtending the same arc are equal. Opposite angles of a cyclic quadrilateral intercept arcs that add to 360°, so their sum is 180°."}
      ],
      check: {"prompt":"One angle of a cyclic quadrilateral is 112°. What is its opposite angle?","options":["56°","68°","112°"],"right":1,"explanation":"Subtract 112° from 180° to get 68°.","hint":"Opposite angles are supplementary."}
    },
    // Midlines and similar triangles
    55: {
      blocks: [
        {"kind":"text","text":"Let ~M~ and ~N~ be the midpoints of ~AB~ and ~AC~. The midpoint segment is parallel to ~BC~ and half as long."},
        {"kind":"formula","text":"MN = BC/2"},
        {"kind":"heading","text":"Scaling a triangle"},
        {"kind":"text","text":"Triangles with the same corresponding angles are similar. A length ratio of ~k~ gives an area ratio of ~k²~ because both base and height scale."},
        {"kind":"text","text":"If ~BC = 10~, then ~MN = 5~. Triangle ~AMN~ has one quarter of the area of ~ABC~."}
      ],
      check: {"prompt":"A triangle has area 36. What area is cut off at a vertex by the corresponding midline?","options":["9","12","18"],"right":0,"explanation":"Both base and height are halved, giving 36/4 = 9.","hint":"Square the length ratio."}
    },
    // Power of a point
    57: {
      blocks: [
        {"kind":"text","text":"A line through a fixed point P meets a circle at X and Y. The product of distances PX and PY stays constant as the line turns through different secant positions."},
        {"kind":"formula","text":"PA · PB = PC · PD"},
        {"kind":"heading","text":"Intersecting chords"},
        {"kind":"text","text":"For chords AB and CD crossing at P, suppose PA = 3, PB = 8 and PC = 4. The product is 24 on either line, so PD = 6."}
      ],
      check: {"prompt":"If PA = 5, PB = 6 and PC = 3, what is PD?","options":["8","10","15"],"right":1,"explanation":"Divide the common product 30 by 3.","hint":"Multiply the two known lengths on the same chord."}
    },
    // Ptolemy’s theorem
    60: {
      blocks: [
        {"kind":"text","text":"In a cyclic quadrilateral ABCD, the product of the diagonals is the sum of the two products of opposite sides."},
        {"kind":"formula","text":"AC · BD = AB · CD + BC · AD"},
        {"kind":"heading","text":"Checking a square"},
        {"kind":"text","text":"For a unit square, each diagonal measures √2. Their product is 2 and the two pairs of opposite sides give ~1 · 1 + 1 · 1 = 2~."},
        {"kind":"text","text":"For a rectangle of sides ~a~ and ~b~, the same identity recovers the Pythagorean theorem."}
      ],
      check: {"prompt":"In a rectangle with sides 3 and 4, what is the product of the diagonals?","options":["7","12","25"],"right":2,"explanation":"The two side products are 9 and 16.","hint":"Add the squares of the side lengths."}
    },
    // Ceva’s theorem
    61: {
      blocks: [
        {"kind":"text","text":"In triangle ABC, place D, E and F inside sides BC, CA and AB respectively. The lines AD, BE and CF meet at one point exactly when"},
        {"kind":"formula","text":"(AF/FB) · (BD/DC) · (CE/EA) = 1","wide":true},
        {"kind":"heading","text":"Three medians"},
        {"kind":"text","text":"At the midpoints every ratio is 1. Their product proves that all three medians meet."},
        {"kind":"text","text":"For the angle bisectors the ratios become ~AC/BC~, ~AB/AC~ and ~BC/AB~ by the angle bisector theorem. The factors cancel."}
      ],
      check: {"prompt":"Two ratios in Ceva’s product are 2 and 3. Which third ratio gives concurrence?","options":["1/6","1/5","6"],"right":0,"explanation":"The product 2 × 3 × 1/6 equals 1.","hint":"Take the reciprocal of the product of the first two ratios."}
    },
    // Types of proof
    63: {
      blocks: [
        {"kind":"text","text":"A direct proof starts with the hypothesis P and derives the conclusion Q. A proof by contrapositive starts by denying Q."},
        {"kind":"formula","text":"(P ⇒ Q)  ⟺  (¬Q ⇒ ¬P)"},
        {"kind":"heading","text":"Testing an implication"},
        {"kind":"text","text":"Switch the truth values of P and Q. The original statement and its contrapositive always agree. Try to make the converse disagree with them."},
        {"kind":"diagram","text":"63"},
        {"kind":"text","text":"For a contradiction, assume the claim is false and derive something impossible. A single counterexample disproves a universal claim."},
        {"kind":"text","text":"For a claim indexed by positive integers, induction proves a starting case and a rule for moving to the next one."}
      ],
      check: {"prompt":"What is the contrapositive of “If n² is even, then n is even”?","options":["n odd ⇒ n² odd","n even ⇒ n² even","n² odd ⇒ n odd"],"right":0,"explanation":"Negate both parts and reverse the direction.","hint":"Start from the negation of “n is even”."}
    },
    // Mathematical induction
    64: {
      blocks: [
        {"kind":"text","text":"To prove a statement for every positive integer, check the first case. Then assume the statement at n and prove it at n + 1."},
        {"kind":"formula","text":"1 + 2 + ⋯ + n = n(n + 1)/2"},
        {"kind":"heading","text":"Adding one more term"},
        {"kind":"text","text":"The base case reads ~1 = 1~. If the formula holds at ~n~, add ~n + 1~ to both sides. Factoring gives ~n(n + 1)/2 + (n + 1) = (n + 1)(n + 2)/2~, exactly the next case."}
      ],
      check: {"prompt":"The sum through 10 is 55. Which term gives the sum through 11?","options":["10","11","12"],"right":1,"explanation":"Add 11 to obtain 66.","hint":"Which number comes right after 10?"}
    },
    // Strong induction and well-ordering
    65: {
      blocks: [
        {"kind":"text","text":"In strong induction, the step for n can use every earlier case from the starting value onward. This is equivalent to well-ordering of the positive integers."},
        {"kind":"formula","text":"P(2), …, P(n − 1) ⇒ P(n)"},
        {"kind":"heading","text":"Every integer above 1 factors into primes"},
        {"kind":"text","text":"The base case 2 is prime. For larger ~n~, a prime needs no further work. Otherwise write ~n = ab~ with both factors between 2 and ~n − 1~. Apply the earlier cases to both factors and combine their factorizations."},
        {"kind":"text","text":"Equivalently, a nonempty set of counterexamples would have a least member. Its smaller factors rule it out."}
      ],
      check: {"prompt":"Which earlier cases directly prove the factorization of 35 using 35 = 5 × 7?","options":["34 only","5 and 7","7 and 28"],"right":1,"explanation":"Both factors are smaller than 35 and greater than 1.","hint":"Use the two factors separately."}
    },
    // Extremal principle and infinite descent
    66: {
      blocks: [
        {"kind":"text","text":"Choose a smallest supposed solution. If the same rules produce a still smaller one, the original choice was impossible."},
        {"kind":"formula","text":"x² + y² = 3z²"},
        {"kind":"heading","text":"Descending through multiples of three"},
        {"kind":"text","text":"Suppose a positive integer solution exists and take one with least ~z~. Squares modulo 3 are 0 or 1, so both ~x~ and ~y~ are divisible by 3."},
        {"kind":"text","text":"Then ~3z²~ is divisible by 9, so 3 divides ~z~ too. Dividing all three variables by 3 gives another positive solution with a smaller last coordinate."}
      ],
      check: {"prompt":"Why does the descent have to stop?","options":["All squares are even","Positive integers have a least element in every nonempty subset"],"right":1,"explanation":"A strictly decreasing sequence of positive integers cannot continue forever.","hint":"Think about the smallest possible positive value."}
    },
    // Strengthening the induction hypothesis
    67: {
      blocks: [
        {"kind":"text","text":"A stronger inductive claim can leave exactly enough room to add the next term. To bound the sum below 2, prove"},
        {"kind":"formula","text":"1 + 1/2² + ⋯ + 1/n² ≤ 2 − 1/n","wide":true},
        {"kind":"heading","text":"Measuring the remaining gap"},
        {"kind":"text","text":"At ~n = 1~ both sides equal 1. To advance the bound we gain ~1/n − 1/(n + 1) = 1/(n(n + 1))~."},
        {"kind":"text","text":"That gain covers the next term ~1/(n + 1)²~. The stronger bound follows, and it is strictly below 2."}
      ],
      check: {"prompt":"How much does the upper bound grow from n = 3 to n = 4?","options":["1/16","1/12","1/4"],"right":1,"explanation":"Subtracting 1/4 from 1/3 gives 1/12.","hint":"Compare 2 − 1/3 with 2 − 1/4."}
    }
  };

  // Typeset the chapter's short, authored expressions locally, including exponents
  // and subscripts. Escape each fragment before inserting any markup.
  function math(source) {
    const italic = text => esc(text).replace(/\b([a-zA-Z])\b/g,'<var>$1</var>')
      .replace(/\b(ak|ax|by|xy|mn|dm|dn|mx|ny|ab)\b/g,'<var>$1</var>')
      .replace(/(\d)([akmnpqxyz])\b/g,'$1<var>$2</var>');
    return source.replace(/\^(\d+|[a-zA-Z])|_(\d+|[a-zA-Z])/g,(_,sup,sub)=>sup?'^{'+sup+'}':'_{'+sub+'}').split(/([\^_]\{[^}]+\})/).map((s,i)=>{
      if(!(i%2))return italic(s);
      const tag=s[0]==='^'?'sup':'sub';
      return `<${tag}>${italic(s.slice(2,-1))}</${tag}>`;
    }).join('');
  }
  const rich = source => source.split(/(~[^~\n]+~)/g).map((part,i) => i%2
    ? `<span class="inline-math">${math(part.slice(1,-1))}</span>` : Notebook.inline(part)).join('');
  const p = source=>`<p>${rich(source)}</p>`;
  const title = source=>`<h3>${rich(source)}</h3>`;
  const formula = (source,long=false) => `<div class="equation${long?' long':''}"><div>${source.split('\n').map(math).join('<br>')}</div></div>`;
  const bullets = lines=>'<ul>'+lines.map(x=>'<li>'+rich(x)+'</li>').join('')+'</ul>';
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

  // Problem text stays connected to the same library entries as daily practice.
  function notation(text) {
    return Notebook.inline(text)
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
  const symbolsFor = topic => {
    const topicSlug=topic.toLowerCase().replaceAll(' ','-');
    return specialSymbols[topicSlug]?
    [...specialSymbols[topicSlug],['²','squared'],['³','cubed'],['⇒','implies'],['⇔','if and only if']]:[
    ['∣','divides'],['∤','does not divide'],['≡','congruent to'],['≠','not equal to'],
    ['²','squared'],['³','cubed'],['≤','less than or equal to'],['≥','greater than or equal to'],
    ['∈','element of'],['ℤ','integers'],['⇒','implies'],['⇔','if and only if']
  ];
  };
  function problem(item,preview){
    const proofSymbols=symbolsFor(item.t);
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
      (item.k==='Problem'&&!preview?disclosure('Write a proof','pencilLine',scratch):'')+
      (item.h?disclosure('Hint','lightbulb','<p>'+notation(item.h)+'</p>'):'')+
      (item.s?disclosure('Worked solution','bookOpenCheck','<p>'+notation(item.s)+'</p>'):'');
  }

  function quickCheck(q){
    return `<section class="lesson-check" aria-labelledby="quick-title">
      <h3 id="quick-title">${icon('circleCheck')} Quick check</h3>
      <p id="mini-prompt">${rich(q.prompt)}</p>
      <div class="check-options" role="group" aria-labelledby="mini-prompt">
        ${q.options.map((v,i)=>`<button type="button" data-option="${i}" aria-pressed="false">${rich(v)}</button>`).join('')}
      </div>
      <div class="check-explanation" role="status"></div>
    </section>`;
  }

  function bindCheck(q,item,reader){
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
      output.innerHTML=ok?'Correct. '+rich(q.explanation):'Try again. '+rich(q.hint);
      output.classList.toggle('right',ok);
    }
    buttons.forEach((button,i)=>button.onclick=()=>{
      if(attempts.get(item)===i)return;
      choose(i);
      Notebook.animateFeedback(output,'enter');
    });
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

  // Old plain-text overrides remain plain until their author chooses to restore the lesson.
  function source(item){
    if(item.k==='Problem')return null;
    if(item.lesson)return item.lesson;
    const seed=Catalog.original(item);
    return seed && item.k===seed.k && item.q===seed.q && !item.h && !item.s
      ? lessons[item.id] || null : null;
  }
  function renderBlock(block){
    const {kind,text}=block;
    switch(kind){
      case 'heading': return title(text);
      case 'formula': return formula(text,block.wide ?? text.length>32);
      case 'list': return bullets(text.split('\n').filter(s=>s.trim()));
      case 'diagram': return text==='0'?'<div id="dot-demo"></div>':'<div id="explore"></div>';
      default: return text.split('\n').filter(s=>s.trim()).map(p).join('');
    }
  }
  function content(item,preview=false){
    const note=source(item);
    if(!note)return problem(item,preview);
    return note.blocks.map(renderBlock).join('') +
      (note.check?quickCheck(note.check):'') + Notebook.help(item);
  }
  function bind(item,reader){
    const lesson=source(item);
    if(!lesson)return;
    if(lesson.check)bindCheck(lesson.check,item,reader);
    const diagram=lesson.blocks.find(b=>b.kind==='diagram');
    if(!diagram)return;
    if(diagram.text==='0')dotDemo(reader.querySelector('#dot-demo'));
    else explore(Number(diagram.text));
  }
  return {source,content,bind,symbolsFor,math,rich,renderBlock};
})();

