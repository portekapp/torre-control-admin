function page() {
  return (
    <div
      className="bg-gray-50 text-gray-800"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center">
                <i className="fas fa-tower-control text-white text-lg"></i>
              </div>
              <h1 className="text-xl font-bold">Torre de Control</h1>
            </div>
            <div className="text-sm text-gray-500">
              Technology
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Page Header */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold mb-4">Política de Privacidad</h1>
          <p className="text-gray-600 max-w-2xl mx-auto">En Torre de Control valoramos la privacidad de nuestros usuarios y estamos comprometidos con proteger la información personal que nos proporcionan.</p>
          <div className="mt-4 inline-block bg-gray-100 px-4 py-2 rounded-lg">
            <p className="text-sm font-medium">Última actualización: <span className="font-bold">10 de octubre de 2025</span></p>
          </div>
        </div>

        {/* Content Sections */}
        <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-sm p-8">
          {/* Introduction */}
          <div className="mb-10">
            <p className="text-gray-700 leading-relaxed">
              En Torre de Control – Technology ("Torre de Control", "nosotros", "nuestro" o "nos"), valoramos la privacidad de nuestros usuarios y estamos comprometidos con proteger la información personal que nos proporcionan a través de nuestra aplicación móvil y nuestro sitio web.
            </p>
            <p className="text-gray-700 leading-relaxed mt-4">
              Esta Política de Privacidad describe cómo recopilamos, utilizamos, almacenamos y protegemos los datos personales de los usuarios, así como los derechos que les asisten conforme a la legislación aplicable en materia de protección de datos.
            </p>
          </div>

          {/* Section 1 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">1</span>
              </div>
              <h2 className="text-xl font-bold">Información que recopilamos</h2>
            </div>
            <p className="text-gray-700 mb-4">La aplicación Torre de Control puede recopilar los siguientes tipos de información:</p>
            <ul className="list-disc pl-8 text-gray-700 space-y-2">
              <li><span className="font-medium">Datos de identificación personal:</span> nombre completo, número telefónico y otros medios de contacto.</li>
              <li><span className="font-medium">Datos de ubicación:</span> ubicación en tiempo real o aproximada del dispositivo, cuando el usuario otorga su consentimiento.</li>
              <li><span className="font-medium">Fotos y archivos:</span> imágenes o documentos que el usuario decida subir o compartir dentro de la aplicación.</li>
              <li><span className="font-medium">Datos de uso y navegación:</span> información técnica sobre el dispositivo, sistema operativo, versión de la app, dirección IP, páginas visitadas y tiempo de uso.</li>
              <li><span className="font-medium">Datos de transporte o movilidad:</span> información relacionada con medios de transporte utilizados por el usuario, si aplica a la funcionalidad del servicio.</li>
            </ul>
          </div>

          {/* Section 2 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">2</span>
              </div>
              <h2 className="text-xl font-bold">Finalidad del tratamiento de los datos</h2>
            </div>
            <p className="text-gray-700 mb-4">Los datos recopilados son utilizados para los siguientes fines:</p>
            <ul className="list-disc pl-8 text-gray-700 space-y-2">
              <li>Proveer, operar y mejorar los servicios ofrecidos en la app.</li>
              <li>Personalizar la experiencia del usuario.</li>
              <li>Facilitar la comunicación entre usuarios y el soporte técnico.</li>
              <li>Procesar solicitudes y brindar asistencia.</li>
              <li>Garantizar la seguridad, integridad y correcto funcionamiento de la plataforma.</li>
              <li>Cumplir con obligaciones legales y regulatorias.</li>
            </ul>
          </div>

          {/* Section 3 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">3</span>
              </div>
              <h2 className="text-xl font-bold">Base legal para el tratamiento</h2>
            </div>
            <p className="text-gray-700">
              El tratamiento de los datos personales se realiza con base en el consentimiento del usuario, así como en la necesidad contractual para la prestación del servicio y el cumplimiento de obligaciones legales.
            </p>
          </div>

          {/* Section 4 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">4</span>
              </div>
              <h2 className="text-xl font-bold">Conservación de los datos</h2>
            </div>
            <p className="text-gray-700">
              Los datos personales serán conservados durante el tiempo necesario para cumplir con las finalidades mencionadas o mientras el usuario mantenga una cuenta activa en la aplicación. Posteriormente, los datos podrán ser eliminados o anonimizados de forma segura.
            </p>
          </div>

          {/* Section 5 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">5</span>
              </div>
              <h2 className="text-xl font-bold">Compartición de datos</h2>
            </div>
            <p className="text-gray-700 mb-4">
              Torre de Control no vende, alquila ni comercializa la información personal de los usuarios.
            </p>
            <p className="text-gray-700 mb-4">
              Podemos compartir ciertos datos únicamente en los siguientes casos:
            </p>
            <ul className="list-disc pl-8 text-gray-700 space-y-2">
              <li>Con proveedores de servicios tecnológicos que nos ayudan a operar la aplicación (por ejemplo, servicios de alojamiento, análisis de uso, o envío de notificaciones).</li>
              <li>Con autoridades competentes, si es requerido por ley o por un proceso legal válido.</li>
            </ul>
            <p className="text-gray-700 mt-4">
              En todos los casos, exigimos que terceros mantengan la confidencialidad y seguridad de la información.
            </p>
          </div>

          {/* Section 6 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">6</span>
              </div>
              <h2 className="text-xl font-bold">Seguridad de la información</h2>
            </div>
            <p className="text-gray-700">
              Implementamos medidas técnicas, administrativas y físicas razonables para proteger la información contra accesos no autorizados, pérdida, alteración o divulgación indebida. Sin embargo, ningún sistema es completamente seguro, por lo que no podemos garantizar la seguridad absoluta de los datos.
            </p>
          </div>

          {/* Section 7 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">7</span>
              </div>
              <h2 className="text-xl font-bold">Derechos del usuario</h2>
            </div>
            <p className="text-gray-700 mb-4">El usuario tiene derecho a:</p>
            <ul className="list-disc pl-8 text-gray-700 space-y-2 mb-6">
              <li>Acceder a sus datos personales.</li>
              <li>Solicitar la rectificación o actualización de su información.</li>
              <li>Solicitar la eliminación de sus datos cuando ya no sean necesarios.</li>
              <li>Revocar su consentimiento para el tratamiento de sus datos.</li>
            </ul>
            <div className="bg-gray-50 p-6 rounded-lg">
              <p className="text-gray-700 mb-2">Para ejercer estos derechos, puede escribirnos a:</p>
              <div className="flex items-center">
                <i className="fas fa-envelope text-gray-600 mr-2"></i>
                <a href="mailto:contacto@torrecontrol.dev" className="text-black font-medium hover:underline">contacto@torrecontrol.dev</a>
              </div>
            </div>
          </div>

          {/* Section 8 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">8</span>
              </div>
              <h2 className="text-xl font-bold">Cambios a esta política</h2>
            </div>
            <p className="text-gray-700">
              Podemos actualizar esta Política de Privacidad en cualquier momento. Las modificaciones entrarán en vigor cuando sean publicadas en nuestro sitio web o en la aplicación. Recomendamos revisar esta política periódicamente.
            </p>
          </div>

          {/* Section 9 */}
          <div className="mb-10">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center mr-3">
                <span className="font-bold">9</span>
              </div>
              <h2 className="text-xl font-bold">Contacto</h2>
            </div>
            <p className="text-gray-700 mb-4">Si tiene dudas o comentarios sobre esta Política de Privacidad, puede comunicarse con nosotros en:</p>
            <div className="flex items-center">
              <i className="fas fa-envelope text-gray-600 mr-2"></i>
              <a href="mailto:contacto@torrecontrol.dev" className="text-black font-medium hover:underline">contacto@torrecontrol.dev</a>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="bg-black text-white py-8 mt-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center space-x-2 mb-4 md:mb-0">
              <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
                <i className="fas fa-tower-control text-black text-sm"></i>
              </div>
              <span className="font-bold">Torre de Control</span>
            </div>
            <div className="text-sm text-gray-300">
              &copy; 2025 Torre de Control - Technology. Todos los derechos reservados.
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}

export default page;
