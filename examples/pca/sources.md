# PCA: source grounding

Prepared 2026-10-01 for a 10-question Socratic quiz; reused unchanged for the 8-question rebuild of 2026-12-19. *Unverified* = not in any source read here.

**Not accessed:** Lever, Krzywinski & Altman (2017), *Nat. Methods* 14:641–642, doi:10.1038/nmeth.4346. Paywalled; not used.

## Sources read

### [JC] Jolliffe & Cadima (2016)
*Phil. Trans. R. Soc. A* 374:20150202, doi:10.1098/rsta.2015.0202. https://pmc.ncbi.nlm.nih.gov/articles/PMC4792409/
- Signs "are arbitrary and only their relative magnitudes and sign patterns are meaningful."
- Fossil teeth (9 variables, 88 teeth): PC1 78.8%, all loadings one sign ("overall size"); PC2 16.7% ("shape"); correlation PCA 93.7% for both. Sea-level pressure (1008 grid points): 21% and 13%.
- Centred rank ≤ min{n−1, p}. PCA is "sensitive to the presence of outliers".

### [Sh] Shlens (2014)
arXiv:1404.1100. https://arxiv.org/abs/1404.1100
- A spring filmed by 3 cameras gives 6 dimensions and 72,000 samples, but has one degree of freedom.
- PCA assumes linearity, orthogonality, and that "large variances have important structure"; Shlens calls the last "sometimes, incorrect".
- It fails on a Ferris wheel, whose one true variable is a nonlinear angle. It removes only second-order dependence.

### [NS] Novembre & Stephens (2008)
*Nat. Genet.* 40:646–649, doi:10.1038/ng.139. https://faculty.eeb.ucla.edu/Novembre/NovembreStephens2008.pdf (supplement not read)
- Even with homogeneous migration and no expansions, PC1–2 are perpendicular gradients and PC3–4 a "saddle" and a "mound". In a 1-D habitat the PCs are sinusoids of rising frequency, and PC1 against PC2 forms a "horseshoe".
- Cause: when similarity decays with distance, the covariance matrices are Toeplitz-type, with sinusoidal eigenvectors.
- PC1 follows the habitat's long axis; clustered sampling separates groups "as if" discrete. In 2-D, PC1 against PC2 "essentially reproduces" geography (their explanation of *Arabidopsis thaliana* PCA).

### [Hi] Hicks, Townes, Teng & Irizarry (2018)
*Biostatistics* 19(4):562–578, doi:10.1093/biostatistics/kxx053. https://pmc.ncbi.nlm.nih.gov/articles/PMC6215955/ (supplement not read)
- Detection rate (share of genes above 1 TPM/CPM) ranges from under 1% to 65% across cells in 15 studies. Its correlation with sequencing depth is 0.096 and 0.139.
- It correlates with the top PCs in all 15, partly because logging constant-sum data gives each cell a mean that depends on detection rate. Removing cell means helps only "some".
- 118 cells from one tumour on two sequencers form two clusters; PC1 tracks detection rate. Across 8 studies, batch is confounded with condition at 82.1–100%.

### [SC] OSCA, Seurat, scran
OSCA Basic ch. 2 and 4, Advanced ch. 4 (https://bioconductor.org/books/release/OSCA.basic/dimensionality-reduction.html); Seurat PBMC3k (https://satijalab.org/seurat/articles/pbmc3k_tutorial.html); scran `R/fixedPCA.R`.
- scran runs a gene-centred, unscaled SVD of log-counts (covariance PCA). Seurat's `ScaleData` gives each gene unit variance "so that highly-expressed genes do not dominate" (correlation PCA).
- In the Zeisel data, library-size factors vary up to 10-fold.
- PCs kept: "typically ranging from 10 to 50"; in Zeisel, 40 instead of 20 adds <4 percentage points. Seurat's elbow is PC9–10, yet PCs 12–13 hold rare-subset markers: "err on the higher side".
- "PCA is a linear technique": the top 2 PCs miss some Zeisel subpopulations.

## Core facts
1. A PC is the unit-length linear combination with maximum variance [JC §2a; Sh].
2. Loadings are eigenvectors of the covariance matrix S; eigenvalues are the PC variances [JC eq. 2.1].
3. PCA is the SVD of the centred data, X* = ULA′: loadings A, scores UL, variance = singular value²/(n−1) [JC eq. 2.2–2.4; scran].
4. The first q PCs give the least-squares best q-dimensional fit (Pearson 1901), nested in q [JC eq. 2.5; Sh]. *Why that equals maximising variance (total = retained + residual) is not spelled out in these sources.*
5. Loadings are orthonormal and scores uncorrelated, but uncorrelated ≠ independent [JC; Sh].
6. Variance explained = λₖ/tr(S); a correlation PCA has tr(R) = p [JC eq. 2.6].
7. Covariance PCs change with units; correlation PCs don't, differ, and often need more components [JC §2c(i)].
8. Standard PCA centres the columns; an uncentred SVD is a different analysis [JC §2c(iii)].
9. A loading vector's sign can be flipped freely [JC].
10. PCA is linear and captures only second-order structure [Sh; SC].

## Misconceptions and pitfalls
- **"PCA finds clusters."** PCA only rotates; clustering runs on the scores [SC]. Clustered sampling looks discrete [NS], and batch alone can make two groups [Hi].
- **"The biggest variance is the biology."** "Sometimes, incorrect" [Sh]; PC1 can track detection rate instead [Hi].
- **"Waves mean events."** Gradients, saddles and horseshoes are the null whenever similarity decays with distance [NS].
- **"Normalising fixes it."** Logging brings back a per-cell offset, and removing it helps only "some" [Hi].
- **Outliers** can have "a disproportionate effect" [JC §3a].
- **Low-variance PCs** are neither reliably noise (rare subsets in PCs 12–13 [SC]) nor reliably signal (high-frequency sinusoids [NS]).
- **How many PCs.** 70% of variance is "common, if subjective" [JC]; 10–50 PCs "often do not differ dramatically", 5 harm results [SC].

## Transfer problems from the learner's field
1. **PC1 as transcripts per bin.** On raw bin counts, one-sign PC1 loadings are [JC]'s "overall size". Does it survive log-normalisation? [Hi]: only partly. *Unverified for Xenium.*
2. **Waves along an organ axis.** A smooth gradient along a villus or any organ axis predicts PC1 along the long axis, PC2 a mid-axis half-wave, and a horseshoe [NS]. What must a mid-zone PC2 show to beat that null?
3. **One section per timepoint.** A PC separating timepoints is then 100% confounded with section [Hi].
4. **ROIs** from a few spots along a continuum separate "as if" discrete [NS].
5. **Scaled vs unscaled.** Which lets a few very abundant panel genes pull PC1 harder [JC §2c(i); SC]?
