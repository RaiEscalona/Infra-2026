import json, sys, time, highspy, numpy as np
d = json.load(open(sys.argv[1])); lim = float(sys.argv[2])
h = highspy.Highs(); h.setOptionValue('output_flag', False); h.setOptionValue('time_limit', lim); h.setOptionValue('mip_rel_gap', 0.02)
lp = highspy.HighsLp(); n, m = d['numCols'], d['numRows']
lp.num_col_, lp.num_row_ = n, m
lp.col_cost_ = np.array(d['slack']); lp.col_lower_ = np.array(d['colLower']); lp.col_upper_ = np.array(d['colUpper'])
lp.row_lower_ = np.array(d['rowLower']); lp.row_upper_ = np.array(d['rowUpper'])
lp.a_matrix_.format_ = highspy.MatrixFormat.kRowwise
lp.a_matrix_.start_ = np.array(d['matrix']['starts']); lp.a_matrix_.index_ = np.array(d['matrix']['indices']); lp.a_matrix_.value_ = np.array(d['matrix']['values'])
lp.integrality_ = [highspy.HighsVarType.kInteger if t == 1 else highspy.HighsVarType.kContinuous for t in d['integrality']]
h.passModel(lp)
t = time.time(); h.run(); dt = time.time() - t
info = h.getInfo()
print(sys.argv[1], 'lim', lim, 'seg', round(dt, 2), 'status', h.modelStatusToString(h.getModelStatus()), 'obj', round(info.objective_function_value, 4), 'gap%', round(info.mip_gap * 100, 1), 'threads', h.getOptionValue('threads')[1] if isinstance(h.getOptionValue('threads'), tuple) else h.getOptionValue('threads'))
