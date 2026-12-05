from data_pipeline.comunes import atiende_dengue


def test_deja_fuera_lo_que_no_atiende_fiebre():
    for nombre in ("Centro Odontológico Santa Inés", "Hospital Psiquiátrico San Camilo", "Clínica de Ojos",
                   "Óptica Univisual", "Laboratorio Clínico Belén", "Clínica de Estética Perfec Body",
                   "Ese Hospital Mentaluniversitario De Risaralda", "Unidad Renal del Sarare", "Veterinaria Valle de Atriz", "IPS Clínica San Francisco - Unidad de Salud Mental"):
        assert not atiende_dengue(nombre), nombre


def test_mantiene_hospitales_y_centros_generales():
    for nombre in ("E.S.E. Hospital San Rafael de Leticia", "Hospital Tomás Uribe Uribe", "Puesto de Salud El Caimo",
                   "Clínica Materno Infantil", "Centro de Salud Santa Rita", "Fundación Clínica Sagrado Corazón",
                   "Hospital Departamental San Rafael", None):  # "departaMENTAL" no es salud mental
        assert atiende_dengue(nombre), nombre


def test_urgencias_y_especialidad_de_osm():
    assert atiende_dengue("Policlínico y Laboratorio de Diagnóstico del Sur")  # policlínico: medicina general
    assert atiende_dengue("Clínica de Fracturas", urgencias=True)  # marca urgencias en OSM
    assert not atiende_dengue("Clínica Nueva", especialidad="dentistry")
    assert atiende_dengue("Clínica Nueva", especialidad="general;dentistry")  # también medicina general
    assert not atiende_dengue("IPS Clínica San Francisco - Unidad de Salud Mental", urgencias=True)
